import { defineComponent, h, ref, useSlots, getCurrentInstance, onMounted, onBeforeUnmount } from 'vue'
import { createRouterSync } from '../parent'
import type { RouteSnapshot, RouterSyncOptions } from '../types'

const CONTAINER_STYLE = { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }
const OVERLAY_STYLE = {
  position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  zIndex: 1,
}
const OVERLAY_HIDDEN_STYLE = { ...OVERLAY_STYLE, opacity: '0', pointerEvents: 'none' }
const SPINNER_STYLE = {
  width: '32px', height: '32px',
  border: '3px solid rgba(0,0,0,0.1)', borderTopColor: 'rgba(0,0,0,0.6)',
  borderRadius: '50%', animation: 'vue-route-bridge-spin 0.8s linear infinite',
}

let keyframesInjected = false
function ensureKeyframes() {
  if (keyframesInjected || typeof document === 'undefined') return
  keyframesInjected = true
  const style = document.createElement('style')
  style.textContent = '@keyframes vue-route-bridge-spin { to { transform: rotate(360deg); } }'
  document.head.appendChild(style)
}

export const RouteBridge = defineComponent({
  name: 'RouteBridge',
  props: {
    src: { type: String, required: true },
    eventType: { type: String, required: true },
    prefix: { type: String, default: '' },
    loginRouteNames: { type: Array as () => string[], default: () => ['login'] },
    stripQuery: { type: Array as () => string[], default: () => ['token', 'from'] },
    targetOrigin: { type: String, default: undefined },
    iframeClass: { type: String, default: 'route-bridge-iframe' },
    iframeTitle: { type: String, default: '' },
    onLogin: { type: Function as unknown as () => ((to: RouteSnapshot) => void) | undefined, default: undefined },
    loadingDuration: { type: Number, default: 300 },
  },
  emits: ['route-change', 'iframe-load'],
  setup(props, { emit }) {
    const instance = getCurrentInstance()
    const router = instance?.appContext?.app?.config?.globalProperties?.$router
    const slots = useSlots()
    const isLoading = ref(true)

    let handle: ReturnType<typeof createRouterSync> | undefined

    function onIframeLoad(event: Event) {
      isLoading.value = false
      emit('iframe-load', event)
    }

    onMounted(() => {
      if (!router) {
        console.warn('[vue-route-bridge] RouteBridge: no router found. Use createParentListener manually.')
        return
      }
      handle = createRouterSync(router, {
        eventType: props.eventType,
        prefix: props.prefix,
        loginRouteNames: props.loginRouteNames,
        stripQuery: props.stripQuery,
        targetOrigin: props.targetOrigin,
        onLogin: props.onLogin,
      })
      handle.onMessage((to) => emit('route-change', to))
      handle.start()
    })

    onBeforeUnmount(() => {
      handle?.stop()
    })

    return () => {
      ensureKeyframes()

      const loading = isLoading.value
      const duration = props.loadingDuration || 300
      const transition = `opacity ${duration}ms ease`

      const iframeStyle = {
        border: 'none', width: '100%', height: '100%',
        opacity: loading ? '0' : '1',
        transition,
      }

      const overlayStyle = loading
        ? { ...OVERLAY_STYLE, transition }
        : { ...OVERLAY_HIDDEN_STYLE, transition }

      const iframe = h('iframe', {
        src: props.src,
        class: props.iframeClass,
        title: props.iframeTitle,
        style: iframeStyle,
        scrolling: 'no',
        onLoad: onIframeLoad,
      })

      const defaultSpinner = h('div', { style: SPINNER_STYLE })
      const loadingContent = slots.loading ? slots.loading() : [defaultSpinner]
      const overlay = h('div', { style: overlayStyle }, loadingContent)

      return h('div', { style: CONTAINER_STYLE }, [iframe, overlay])
    }
  },
})
