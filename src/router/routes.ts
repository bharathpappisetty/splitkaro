import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/splash',
    name: 'splash',
    component: () => import('@/pages/SplashPage.vue'),
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/pages/DashboardPage.vue'),
      },
      {
        path: 'groups',
        name: 'groups',
        component: () => import('@/pages/GroupsPage.vue'),
      },
      {
        path: 'groups/new',
        name: 'group-new',
        component: () => import('@/pages/GroupFormPage.vue'),
      },
      {
        path: 'groups/:groupId',
        name: 'group-details',
        component: () => import('@/pages/GroupDetailsPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/edit',
        name: 'group-edit',
        component: () => import('@/pages/GroupFormPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/members',
        name: 'group-members',
        component: () => import('@/pages/MembersPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/members/new',
        name: 'member-new',
        component: () => import('@/pages/MemberFormPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/members/:memberId/edit',
        name: 'member-edit',
        component: () => import('@/pages/MemberFormPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/expenses',
        name: 'group-expenses',
        component: () => import('@/pages/ExpensesPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/expenses/new',
        name: 'expense-new',
        component: () => import('@/pages/ExpenseFormPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/expenses/:expenseId',
        name: 'expense-details',
        component: () => import('@/pages/ExpenseDetailPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/expenses/:expenseId/edit',
        name: 'expense-edit',
        component: () => import('@/pages/ExpenseFormPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/balances',
        name: 'group-balances',
        component: () => import('@/pages/GroupBalancesPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/reports',
        name: 'group-reports',
        component: () => import('@/pages/GroupReportPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/settlements',
        name: 'group-settlements',
        component: () => import('@/pages/SettlementsPage.vue'),
        props: true,
      },
      {
        path: 'groups/:groupId/settlements/new',
        name: 'settlement-new',
        component: () => import('@/pages/SettlementFormPage.vue'),
        props: true,
      },
      {
        path: 'activity',
        name: 'activity',
        component: () => import('@/pages/ActivityPage.vue'),
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/pages/SettingsPage.vue'),
      },
      {
        path: 'backup',
        name: 'backup',
        component: () => import('@/pages/BackupPage.vue'),
      },
    ],
  },

  // Always leave this as last one.
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue'),
  },
];

export default routes;
