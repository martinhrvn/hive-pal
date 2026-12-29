import { Lightbulb } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  MainContent,
  PageAside,
  PageGrid,
} from '@/components/layout/page-grid-layout';
import {
  buildFaqJsonLd,
  buildStructuredData,
  buildWebApplicationJsonLd,
  type FaqItem,
  type ToolKind,
} from './structured-data';
import { TipsCard, type TipItem } from './tips-card';
import { ToolFaq } from './tool-faq';
import { ToolMeta } from './tool-meta';
import { ToolPageHeader } from './tool-page-header';
import { ToolSignupCard } from './tool-signup-card';

interface ToolPageProps {
  /**
   * The tool's copy, e.g. 'tools.splitPlanner': title, description, intro,
   * meta.*, signup.*, tips[] and faq[].
   */
  readonly ns: string;
  /** Language-neutral path, e.g. '/tools/split-planner'. */
  readonly path: string;
  readonly kind: ToolKind;
  /** The inputs and results. */
  readonly children: React.ReactNode;
}

/**
 * Frame of a calculator page: head tags, header, the tool itself, the sign-up
 * card under its result, FAQ and tips.
 */
export function ToolPage({ ns, path, kind, children }: ToolPageProps) {
  const { t } = useTranslation('common');
  // The visible FAQ and its structured data share one translated source.
  const faq = t(`${ns}.faq`, { returnObjects: true }) as FaqItem[];
  const tips = t(`${ns}.tips`, { returnObjects: true }) as TipItem[];

  return (
    <PageGrid>
      <ToolMeta
        title={t(`${ns}.meta.title`)}
        description={t(`${ns}.meta.description`)}
        path={path}
        structuredData={buildStructuredData(
          buildWebApplicationJsonLd({
            name: t(`${ns}.title`),
            path,
            kind,
            description: t(`${ns}.meta.description`),
          }),
          buildFaqJsonLd(faq),
        )}
      />
      <MainContent>
        <ToolPageHeader
          title={t(`${ns}.title`)}
          description={t(`${ns}.description`)}
          intro={t(`${ns}.intro`)}
        />
        <div className="space-y-4">
          {children}
          <ToolSignupCard
            title={t(`${ns}.signup.title`)}
            body={t(`${ns}.signup.body`)}
            cta={t(`${ns}.signup.cta`)}
          />
        </div>
        <ToolFaq title={t('tools.shared.faqTitle')} items={faq} />
      </MainContent>
      <PageAside>
        <TipsCard
          icon={<Lightbulb className="h-5 w-5" />}
          title={t('tools.shared.tipsTitle')}
          items={tips}
        />
      </PageAside>
    </PageGrid>
  );
}
