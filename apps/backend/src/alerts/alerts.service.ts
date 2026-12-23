import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import { apiaryReadScope, apiaryWriteScope } from '../common';
import { CustomLoggerService } from '../logger/logger.service';
import { Alert, Prisma } from '@/prisma/client';
import {
  CreateAlert,
  UpdateAlert,
  AlertResponse,
  AlertFilter,
} from 'shared-schemas';
import { AlertIssue } from './interfaces';

@Injectable()
export class AlertsService {
  constructor(
    private prisma: PrismaService,
    private logger: CustomLoggerService,
  ) {
    this.logger.setContext('AlertsService');
  }

  async create(createAlertDto: CreateAlert): Promise<AlertResponse> {
    this.logger.log(`Creating new alert of type: ${createAlertDto.type}`);

    const alert = await this.prisma.alert.create({
      data: {
        type: createAlertDto.type,
        message: createAlertDto.message,
        severity: createAlertDto.severity,
        metadata: (createAlertDto.metadata as Record<string, string>) ?? null,
        hiveId: createAlertDto.hiveId || null,
      },
    });

    this.logger.log(`Alert created with ID: ${alert.id}`);
    return this.mapToResponse(alert);
  }

  async findAll(
    filter: ApiaryScopeFilter & AlertFilter,
  ): Promise<AlertResponse[]> {
    this.logger.log(
      `Finding alerts for apiary ${filter.apiaryId} and user ${filter.userId}`,
    );

    const where: Prisma.AlertWhereInput = {};

    // Add hive filter with apiary/user context
    if (filter.hiveId) {
      where.hive = {
        id: filter.hiveId,
        apiary: apiaryReadScope(filter),
      };
    } else {
      // If no specific hive, ensure all alerts belong to user's apiaries
      where.OR = [
        // Hive-specific alerts
        { hive: { apiary: apiaryReadScope(filter) } },
        // General alerts (no hiveId) - would need different context in future
        {
          hiveId: null,
        },
      ];
    }

    // Add other filters
    if (filter.type) where.type = filter.type;
    if (filter.severity) where.severity = filter.severity;
    if (filter.status) {
      where.status = filter.status;
    } else if (!filter.includeSuperseded) {
      // By default, exclude SUPERSEDED alerts
      where.status = {
        not: 'SUPERSEDED',
      };
    }

    const alerts = await this.prisma.alert.findMany({
      where: where,
      include: {
        hive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return alerts.map((alert) => this.mapToResponse(alert));
  }

  async findOne(id: string, filter: ApiaryScopeFilter): Promise<AlertResponse> {
    this.logger.log(`Finding alert with ID: ${id}`);
    return this.getAccessibleAlert(id, apiaryReadScope(filter));
  }

  /**
   * Load an alert the user can access: hive alerts are scoped by the hive's
   * apiary (read or write scope), general alerts (no hive) are visible to all.
   */
  private async getAccessibleAlert(
    id: string,
    apiary: Prisma.ApiaryWhereInput,
  ): Promise<AlertResponse> {
    const alert = await this.prisma.alert.findFirst({
      where: {
        id,
        OR: [
          // Hive-specific alerts
          { hive: { apiary } },
          // General alerts (no hiveId)
          {
            hiveId: null,
          },
        ],
      },
      include: {
        hive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!alert) {
      this.logger.warn(
        `Alert with ID: ${id} not found or user doesn't have access`,
      );
      throw new NotFoundException(`Alert with id ${id} not found`);
    }

    return this.mapToResponse(alert);
  }

  async update(
    id: string,
    updateAlertDto: UpdateAlert,
    filter: ApiaryScopeFilter,
  ): Promise<AlertResponse> {
    this.logger.log(`Updating alert with ID: ${id}`);

    // Verify alert exists and the user can write to its apiary
    await this.getAccessibleAlert(id, apiaryWriteScope(filter));

    const updatedAlert = await this.prisma.alert.update({
      where: { id },
      data: updateAlertDto,
      include: {
        hive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    this.logger.log(`Alert with ID: ${id} updated successfully`);
    return this.mapToResponse(updatedAlert);
  }

  async dismiss(id: string, filter: ApiaryScopeFilter): Promise<AlertResponse> {
    return this.update(id, { status: 'DISMISSED' }, filter);
  }

  async resolve(id: string, filter: ApiaryScopeFilter): Promise<AlertResponse> {
    return this.update(id, { status: 'RESOLVED' }, filter);
  }

  async processIssues(hiveId: string, issues: AlertIssue[]): Promise<void> {
    this.logger.log(`Processing ${issues.length} issues for hive ${hiveId}`);

    for (const issue of issues) {
      await this.processIssue(hiveId, issue);
    }
  }

  private async processIssue(hiveId: string, issue: AlertIssue): Promise<void> {
    // Find existing active or dismissed alerts of the same type for this hive
    const existingAlerts = await this.prisma.alert.findMany({
      where: {
        hiveId,
        type: issue.type,
        status: {
          in: ['ACTIVE', 'DISMISSED'],
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const { occurrence } = issue;
    const isSameOccurrence = (alert: Alert) =>
      (alert.metadata as { occurrence?: string } | null)?.occurrence ===
      occurrence;

    // The user already dismissed an alert about exactly this
    if (
      occurrence &&
      existingAlerts.some(
        (alert) =>
          alert.status === 'DISMISSED' &&
          alert.severity === issue.severity &&
          isSameOccurrence(alert),
      )
    ) {
      return;
    }

    // Check if we have an active alert with the same severity
    const activeAlertWithSameSeverity = existingAlerts.find(
      (alert) =>
        alert.status === 'ACTIVE' &&
        alert.severity === issue.severity &&
        (!occurrence || isSameOccurrence(alert)),
    );

    if (activeAlertWithSameSeverity) {
      // No change needed - alert already exists with same severity
      this.logger.debug(
        `Alert already exists for ${issue.type} with severity ${issue.severity}`,
      );
      return;
    }

    // Check if we have alerts with different severity
    const existingActiveAlert = existingAlerts.find(
      (alert) => alert.status === 'ACTIVE',
    );
    existingAlerts.find((alert) => alert.status === 'DISMISSED');

    // The active alert has a different severity or occurrence: supersede it
    if (existingActiveAlert) {
      await this.prisma.alert.update({
        where: { id: existingActiveAlert.id },
        data: { status: 'SUPERSEDED' },
      });
      this.logger.log(
        `Superseded existing alert ${existingActiveAlert.id} due to a severity or occurrence change`,
      );
    }

    // If there's only a dismissed alert, we can create a new one (escalation)
    // If there was an active alert that we just superseded, create new one
    // If there are no existing alerts, create new one
    if (!activeAlertWithSameSeverity) {
      await this.prisma.alert.create({
        data: {
          hiveId,
          type: issue.type,
          message: issue.message,
          severity: issue.severity,
          metadata: occurrence
            ? { ...issue.metadata, occurrence }
            : issue.metadata,
          status: 'ACTIVE',
        },
      });
      this.logger.log(
        `Created new alert for ${issue.type} with severity ${issue.severity}`,
      );
    }
  }

  private mapToResponse(
    alert: Alert & { hive?: { id: string; name: string } | null },
  ): AlertResponse {
    return {
      id: alert.id,
      hiveId: alert.hiveId ?? undefined,
      type: alert.type,
      message: alert.message,
      severity: alert.severity,
      status: alert.status,
      metadata: alert.metadata as Record<string, string>,
      createdAt: alert.createdAt.toISOString(),
      updatedAt: alert.updatedAt.toISOString(),
    };
  }
}
