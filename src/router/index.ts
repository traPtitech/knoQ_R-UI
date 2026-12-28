import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import Home from '/@/pages/HomePage.vue'
import EventList from '/@/pages/EventList.vue'
import EventDetail from '/@/pages/EventDetail.vue'
import CreateEvent from '/@/pages/CreateEvent.vue'
import GroupList from '/@/pages/GroupList.vue'
import MyPage from '/@/pages/MyPage.vue'
import SearchPage from '/@/pages/SearchPage.vue'
import ArrangementPage from '/@/pages/ArrangementPage.vue'
import CreateDraftEvent from '/@/pages/CreateDraftEvent.vue'
import EditEvent from '/@/pages/EditEvent.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'Home', component: Home },
  {
    path: '/events/new',
    name: 'create_event',
    component: CreateEvent
  },
  {
    path: '/events/edit/:id',
    name: 'edit_event',
    component: EditEvent
  },
  {
    path: '/rooms/new',
    name: 'create_room',
    redirect: '/rooms/manage'
  },
  {
    path: '/events',
    name: 'events',
    component: EventList
  },
  {
    path: '/events/:id',
    name: 'EventDetail',
    component: EventDetail,
    meta: { headerTitle: 'Event Detail' }
  },
  {
    path: '/groups',
    name: 'groups',
    component: GroupList
  },
  {
    path: '/me',
    name: 'MyPage',
    component: MyPage
  },
  {
    path: '/calendar',
    name: 'Calendar',
    component: () => import('../pages/CalendarPage.vue')
  },
  {
    path: '/rooms',
    name: 'rooms',
    component: () => import('../pages/RoomsCalendarPage.vue')
  },
  {
    path: '/rooms/manage',
    name: 'room_management',
    component: () => import('/@/pages/RoomManagementPage.vue')
  },
  {
    path: '/callback',
    name: 'Callback',
    redirect: '/'
  },
  {
    path: '/arrangement',
    name: 'arrangement',
    component: ArrangementPage
  },
  {
    path: '/draft-events',
    name: 'draft_events',
    component: () => import('../pages/DraftEventList.vue')
  },
  {
    path: '/draft-events/new',
    name: 'create_draft_event',
    component: CreateDraftEvent
  },
  {
    path: '/draft-events/:id',
    name: 'DraftEventDetail',
    component: () => import('../pages/DraftEventDetail.vue')
  },
  {
    path: '/draft-events/:id/manage',
    name: 'DraftEventManage',
    component: () => import('../pages/DraftEventManage.vue')
  },
  {
    path: '/draft-events/:id/edit',
    name: 'EditDraftEvent',
    component: () => import('/@/pages/EditDraftEvent.vue')
  },
  {
    path: '/search',
    name: 'search',
    component: SearchPage
  },
  {
    path: '/ical',
    name: 'iCal',
    component: () => import('../pages/IcalPage.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
