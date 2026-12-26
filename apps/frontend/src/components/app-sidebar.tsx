import { useMemo, type ComponentProps } from 'react';
import type { TFunction } from 'i18next';
import {
  HomeIcon,
  PieChart,
  Settings2,
  MapPin,
  Droplets,
  Package,
  FlaskConical,
  Layers,
  Calendar,
  BarChart3,
  MessageSquare,
  Crown,
  FolderOpen,
  Wrench,
  Scale,
  BotMessageSquare,
  BookOpen,
  ListTodo,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFeatures } from '@/api/hooks/useFeatures';

import { NavMain, type NavItem } from '@/components/nav-main';
import { NavHives } from '@/components/nav-hives.tsx';
import { NavUser } from '@/components/nav-user';
import { NavAdmin } from '@/components/nav-admin';
import { LanguageSwitcher } from '@/components/language-switcher';
import { ApiarySwitcher } from '@/components/apiary-switcher.tsx';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar';

const getNavItems = (t: TFunction<'common'>, aiEnabled: boolean): NavItem[] => [
  {
    title: t('navigation.apiaries', { defaultValue: 'Apiaries' }),
    url: '/apiaries',
    icon: MapPin,
    defaultOpen: true,
    items: [
      {
        title: t('navigation.allApiaries', { defaultValue: 'All Apiaries' }),
        url: '/apiaries',
      },
      {
        title: t('navigation.createApiary', {
          defaultValue: 'Create Apiary',
        }),
        url: '/apiaries/create',
      },
    ],
  },
  {
    title: t('navigation.hives', { defaultValue: 'Hives' }),
    url: '/hives',
    icon: HomeIcon,
    defaultOpen: true,
    items: [
      {
        title: t('navigation.allHives', { defaultValue: 'All Hives' }),
        url: '/hives',
      },
    ],
  },
  {
    title: t('navigation.queens'),
    url: '/queens',
    icon: Crown,
    defaultOpen: true,
    items: [
      {
        title: t('navigation.allQueens'),
        url: '/queens',
      },
    ],
  },
  {
    title: t('navigation.todos', { defaultValue: 'Todos' }),
    url: '/todos',
    icon: ListTodo,
    defaultOpen: true,
    items: [
      {
        title: t('navigation.allTodos', { defaultValue: 'All Todos' }),
        url: '/todos',
      },
    ],
  },
  {
    title: t('navigation.inspections'),
    url: '/inspections',
    icon: PieChart,
    defaultOpen: true,
    items: [
      {
        title: t('navigation.allInspections', {
          defaultValue: 'All Inspections',
        }),
        url: '/inspections',
      },
      {
        title: t('navigation.schedule', { defaultValue: 'Schedule' }),
        url: '/inspections/schedule',
      },
      {
        title: t('navigation.batchInspections'),
        url: '/batch-inspections',
      },
      {
        title: t('navigation.recent', { defaultValue: 'Recent' }),
        url: '/inspections/list/recent',
      },
      {
        title: t('navigation.upcoming', { defaultValue: 'Upcoming' }),
        url: '/inspections/list/upcoming',
      },
    ],
  },
  {
    title: t('navigation.calendar', { defaultValue: 'Calendar' }),
    url: '/calendar',
    icon: Calendar,
  },
  {
    title: t('navigation.harvests', { defaultValue: 'Harvests' }),
    url: '/harvests',
    icon: Droplets,
    defaultOpen: true,
    items: [
      { title: t('navigation.allHarvests'), url: '/harvests' },
      { title: t('navigation.lots'), url: '/harvests/lots' },
    ],
  },
  {
    title: t('navigation.reports', { defaultValue: 'Reports' }),
    url: '/reports',
    icon: BarChart3,
  },
  {
    title: t('navigation.actions', { defaultValue: 'Bulk Add' }),
    url: '/actions/bulk',
    icon: Layers,
  },
  {
    title: t('navigation.files', { defaultValue: 'Files' }),
    url: '/files',
    icon: FolderOpen,
  },
  {
    title: t('navigation.equipment', { defaultValue: 'Equipment' }),
    url: '/equipment',
    icon: Package,
  },
  {
    title: t('navigation.treatmentProducts', {
      defaultValue: 'Treatment products',
    }),
    url: '/treatment-products',
    icon: FlaskConical,
  },
  ...(aiEnabled
    ? [
        {
          title: t('navigation.assistant', { defaultValue: 'AI-Assistant' }),
          url: '/assistant',
          icon: BotMessageSquare,
        },
      ]
    : []),
  {
    title: t('navigation.hivehub', { defaultValue: 'HiveHub' }),
    url: '/hivescale',
    icon: Scale,
  },
  {
    title: t('navigation.tools', { defaultValue: 'Tools' }),
    url: '/tools/syrup-calculator',
    icon: Wrench,
    items: [
      {
        title: t('navigation.syrupCalculator', {
          defaultValue: 'Syrup Calculator',
        }),
        url: '/tools/syrup-calculator',
      },
      {
        title: t('navigation.broodTimeline', {
          defaultValue: 'Brood Timeline',
        }),
        url: '/tools/brood-timeline',
      },
      {
        title: t('navigation.swarmManagement', {
          defaultValue: 'Swarm Management',
        }),
        url: '/tools/swarm-management',
      },
      {
        title: t('navigation.liebefelder', {
          defaultValue: 'Liebefelder Method',
        }),
        url: '/tools/liebefelder',
      },
      {
        title: t('navigation.varroaManagement', {
          defaultValue: 'Varroa Management',
        }),
        url: '/tools/varroa-management',
      },
    ],
  },
  {
    title: t('navigation.settings', { defaultValue: 'Settings' }),
    url: '/settings',
    icon: Settings2,
  },
  {
    title: t('navigation.documentation', { defaultValue: 'Documentation' }),
    url: 'https://docs.hivepal.app',
    icon: BookOpen,
    external: true,
  },
  {
    title: t('feedback.sendFeedback', { defaultValue: 'Send Feedback' }),
    url: 'https://github.com/martinhrvn/hive-pal/issues',
    icon: MessageSquare,
    external: true,
  },
];

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  const { t } = useTranslation('common');
  const { data: features } = useFeatures();
  const aiEnabled = features?.aiEnabled ?? false;
  const navItems = useMemo(() => getNavItems(t, aiEnabled), [t, aiEnabled]);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <ApiarySwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} />
        <NavAdmin />
        <NavHives />
        <LanguageSwitcher />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
