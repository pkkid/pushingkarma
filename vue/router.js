import {createRouter, createWebHistory} from 'vue-router'
import HomeView from '@/views/Home.vue'

const router = createRouter({
  mode: 'history',
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {path:'/', name:'home', component:HomeView},
    {path:'/notes', name:'notes', component: () => import('@/views/notes/Notes.vue')},
    {path:'/projects/:slug', name:'project', component: () => import('@/views/projects/Project.vue')},
    {path:'/resume', name:'resume', component: () => import('@/views/resume/Resume.vue')},
    {path:'/budget', name:'budget', component: () => import('@/views/budget/Budget.vue')},
    {path:'/stocks', name:'stocks', component: () => import('@/views/stocks/Stocks.vue')},
    {path:'/newtab', name:'newtab', component: () => import('@/views/newtab/NewTab.vue')},
    {path:'/apidoc', name:'apidoc', component: () => import('@/views/api/ApiDoc.vue')},
  ],
  scrollBehavior(to, from, savedPosition) {
    // On a direct visit to /#splash, the homepage may still be mounting.
    const target = to.hash && document.getElementById(to.hash.slice(1))
    return {top:target?.offsetTop ?? 0, left:0, behavior:'smooth'}
  },
})

export default router
