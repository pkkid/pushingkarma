<template>
  <Modal id='account-modal' :visible='visible' closeButton closeOnEsc @close='emit("close")'>
    <div id='account'>
      <div class='content lightbg'>
        
        <!-- Login Form (name and autocomplete attributes let password managers fill it) -->
        <form v-if='!user' class='loginform' @submit.prevent='login'>
          <h2>Login to PushingKarma</h2>
          <Quote style='margin-bottom:10px;'/>
          <label for='email'>Email</label>
          <input id='email' ref='emailEl' name='email' type='email' autocomplete='username' v-model='email'/>
          <label for='password'>Password</label>
          <input id='password' name='password' type='password' autocomplete='current-password' v-model='password'/>
          <button type='submit' style='margin-top:20px;'>Login</button>
        </form>
        
        <!-- Current User Data -->
        <div v-else class='lightbg'>
          <h2>Welcome {{user.first_name}}!</h2>
          <Quote style='margin-bottom:10px;'/>
          <dl style='grid-template-columns: 70px 230px;'>
            <dt>Joined</dt><dd>{{utils.formatDate(user.date_joined, 'MMM D, YYYY')}}</dd>
            <dt>Login</dt><dd>{{utils.timeAgo(user.last_login ? new Date(user.last_login).getTime() : null)}}</dd>
            <dt>Email</dt><dd>{{user.email}}</dd>
            <dt>Apikey</dt><dd class='apikey-row'>
              <button v-if='user.apikey' type='button' class='apikey' @click='showApikey = !showApikey'
                :title='showApikey ? "Hide API key" : "Show API key"'>
                <span v-if='showApikey'>{{user.apikey}}</span>
                <span v-else class='masked' aria-hidden='true'>{{'•'.repeat(user.apikey.length)}}</span>
              </button>
              <span v-else class='dim'>None</span>
              <div v-if='!apikeyAuth' class='apikey-links'>
                <a v-if='user.apikey' @click.prevent='copyApikey'>Copy</a>
                <a @click.prevent='user.apikey ? confirmRegenerate = true : generateApikey()'>{{user.apikey ? 'Regenerate' : 'Generate'}}</a>
              </div>
            </dd>
          </dl>
          <button v-if='!apikeyAuth' style='margin-top:20px;' @click='logout'>Logout</button>
          <div v-else class='dim apikey-note'>Signed in with your api key.</div>
        </div>

      </div>
      <div class='image vignette'></div>
    </div>
  </Modal>
  <ConfirmModal id='apikey-confirm' :visible='confirmRegenerate' title='Regenerate Api Key' confirmLabel='Regenerate' danger
    message='Anything using your current api key (like your new tab page) will stop working until you update it with the new key.'
    @confirm='generateApikey' @cancel='confirmRegenerate = false'/>
</template>

<script setup>
  import {computed, inject, nextTick, ref, watch} from 'vue'
  import {ConfirmModal, Modal, Quote} from '@/components'
  import {api, utils} from '@/utils'

  const {user, setUser} = inject('user')
  const {globalvars} = inject('globalvars')
  const {notify} = inject('notify')
  const confirmRegenerate = ref(false)              // True when asking to confirm regenerating the api key
  const showApikey = ref(false)
  const apikeyAuth = computed(() => Boolean(globalvars.value?.apikey_auth))  // Signed in with an api key
  const emit = defineEmits(['close'])
  const email = ref('')
  const password = ref('')
  const emailEl = ref(null)                         // Email input, focused when the login form opens
  const props = defineProps({
    visible: {type:Boolean, required:true},
  })

  // Hide the key when the panel closes or the key changes
  watch([() => props.visible, () => user.value?.apikey], function() {
    showApikey.value = false
  })

  // Focus the email input when the login form is opened
  watch(() => props.visible, async function(visible) {
    if (!visible || user.value) { return }
    await nextTick()
    emailEl.value?.focus()
  })

  // Login
  // Login using username/password
  const login = async function() {
    var params = {email:email.value, password:password.value}
    var {data} = await api.Main.login(params)
    if (data.id) {
      setUser(data)
      console.info(`Logged in as ${user.value.email}`)
    }
  }

  // Generate Api Key
  // Create a new api key, revoking the old one
  const generateApikey = async function() {
    confirmRegenerate.value = false
    try {
      const {data} = await api.Main.generateApikey()
      setUser(data)
      notify('Api Key Generated', 'Update anything using your old key, like your new tab page.', 'mdi-key-variant')
    } catch (err) {
      notify('Api Key Error', err.response?.data?.message || err.message, 'mdi-alert')
    }
  }

  // Copy Api Key
  // Copy the api key to the clipboard
  const copyApikey = function(event) {
    utils.animate(event.target, 'rotate-bounce', 500)
    utils.copyText(user.value.apikey)
  }

  // Logout
  // Log out of the current session
  const logout = async function() {
    await api.Main.logout()
    setUser(null)
    email.value = ''
    password.value = ''
  }
</script>

<style>
  #account {
    display: flex;
    flex-direction: row;
    .content { padding: 20px 0 20px 20px; }
    .content > * {
      width: 350px;
      padding: 0px 20px 0px 0px;
      display: flex;
      flex-direction: column;
    }
    .quote {
      font-style: italic;
      color: var(--dim);
      font-size: 13px;
      line-height: 1.5;
    }
    .image {
      background-image: url('/static/img/backgrounds/ai-2025-mtnfield.png');
      background-position: center center;
      background-size: cover;
      height: 400px;
      width: 400px;
    }
    a { display: inline-block; }
    .dim { color: var(--dim); }
    /* The global dd style hides x overflow, which turns y overflow into a scrollbar that
     * flashes while the Copy link's bounce animation pokes out. The key wraps, so allow it. */
    .apikey-row { overflow: visible; }
    .apikey {
      background: none;
      color: inherit;
      font-family: var(--fontfamily-code);
      font-size: 12px;
      padding: 0;
      text-align: left;
      text-decoration: none;
      word-break: break-all;
      &:focus-visible { outline: 1px solid var(--accent); }
      .masked { display: inline-block; filter: blur(3px); }
    }
    .apikey-links { display: flex; font-size: 10px; gap: 10px; }
    .apikey-note { font-size: 12px; margin-top: 20px; }
  }
  #account-modal .modal-wrap {
    background: transparent;
    min-height: 340px !important;
    .modal-content { padding: 0; }
  }
</style>

