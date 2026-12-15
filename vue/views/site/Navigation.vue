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
  </div>
</template>

<script setup>
  import {inject, ref} from 'vue'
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
    }
    #content {
      padding-left: var(--navwidth);
    }
  }

  /* Keep the home and project menus above the content on narrow screens. */
  @media screen and (max-width: 800px) {
    body.leftnav:has(#content > :is(#home, #project)) {
      --navwidth: 0px;
      #navigation {
        position: relative;
        height: 60px;
        width: 100%;
        #logo { width: 64px; height: 60px; }
        #logo .logoimg { width: 44px; top: 14px; left: 12px; }
        #logo .logotxt { display: none; }
        .sitelinks {
          flex-direction: row;
          gap: clamp(12px, 4vw, 28px);
          margin: 0 14px 0 70px;
          align-items: center;
          height: 60px;
          overflow-x: auto;
          font-size: clamp(10px, 2.8vw, 13px);
          a:before { display: none; }
        }
      }
      #footer { padding-left: 0; }
      #footer .harbormap { top: 0; clip-path: none; }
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
