<template>
  <div id='navigation' class='darkbg'>
    <Logo/>
    <Account :visible='showAccount' @close='showAccount=false'/>
    <div class='sitelinks'>
      <div class='home'><router-link to='/#splash'>Home</router-link></div>
      <div class='projects'><router-link to='/#projects'>Projects</router-link></div>
      <div class='notes'><router-link to='/notes'>Notes</router-link></div>
      <template v-if='user?.id'>
        <div class='budget'><router-link to='/budget'>Budget</router-link></div>
        <div class='stocks'><router-link to='/stocks'>Stocks</router-link></div>
        <div class='apidoc'><a href='/apidoc'>API</a></div>
      </template>
      <div class='account'><a href='#' @click.prevent='showAccount=true'>Profile</a></div>
    </div>
    <ProjectList v-if='$route.name == "project"'/>
  </div>
</template>

<script setup>
  import {inject, ref} from 'vue'
  import {ProjectList} from '@/views/projects'
  import {Account, Logo} from '@/views/site'

  const {user} = inject('user')
  const showAccount = ref(false)
</script>

<style>
  /* Base Navigation Styles */
  #navigation {
    .sitelinks {
      display: flex;
      flex-wrap: nowrap;
      justify-content: space-between;
      width: 100%;
      a {
        font-weight: 400;
        letter-spacing: 1px;
        position: relative;
        text-decoration: none;
        text-transform: uppercase;
      }
      /* Hover line grows under the link from left to right */
      a:before {
        background-color: var(--darkbg-bg0);
        bottom: -4px;
        content: "";
        height: 2px;
        left: 0px;
        position: absolute;
        transition: all .3s ease;
        width: 0px;
      }
      a:hover:before {
        background-color: var(--accent);
        width: 100%;
      }
    }
  }

  /* Left Navigation */
  body.leftnav {
    --navwidth: 300px;
    --navheight: 0px;
    #navigation {
      display: flex;
      flex-direction: column;
      height: 100vh;
      position: fixed;
      width: var(--navwidth);
      z-index: 10;
      .sitelinks {
        flex-direction: column;
        gap: 15px;
        justify-content: flex-start;
        margin: 250px 0 20px 66px;
        overflow-y: auto;
        width: auto;
        a:before {
          bottom: 50%;
          left: calc(100% + 10px);
        }
        a:hover:before { width: 35px; }
      }
      /* Keep the links compact above the project list on project pages. */
      &:has(#projectlist) .sitelinks {
        column-gap: 28px;
        flex-direction: row;
        flex-shrink: 0;
        flex-wrap: wrap;
        justify-content: center;
        margin: 212px 18px 34px 18px;
        overflow: visible;
        row-gap: 12px;
        a:before { bottom: -4px; left: 0; }
        a:hover:before { width: 100%; }
      }
    }
    #content {
      padding-left: var(--navwidth);
    }
  }

  /* Top Navigation */
  body.topnav {
    --navwidth: 0px;
    --navheight: 60px;
    #navigation {
      height: 60px;
      line-height: var(--navheight);
      box-shadow: 0px 1px 2px #0003;
      position: fixed;
      width: 100vw;
      z-index: 10;
      .sitelinks {
        width: calc(100vw - 320px - 20px);
        margin-left: 320px;
        justify-content: flex-start;
        gap: clamp(12px, 6vw - 40px, 70px);
        div.account {
          margin-left: auto;
          padding-right: 30px;
          a:hover:before { display: none; }
        }
      }
    }
    #content {
      padding-top: var(--navheight);
    }
  }

  /* Print */
  @media print {
    #navigation { display: none; }
    body.leftnav #content, body.topnav #content { padding: 0; }
  }

</style>
