import { createRouterSync } from '../parent'
import type { RouteSnapshot } from '../types'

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

/**
 * Vue 2 component for parent-side iframe route sync.
 * Uses Options API for maximum compatibility with Vue 2.
 */
export const RouteBridge: any = {
  name: 'RouteBridge',
  props: {
    src: { type: String, required: true },
    eventType: { type: String, required: true },
    prefix: { type: String, default: '' },
    loginRouteNames: { type: Array, default: () => ['login'] },
    stripQuery: { type: Array, default: () => ['token', 'from'] },
    targetOrigin: { type: String, default: undefined },
    iframeClass: { type: String, default: 'route-bridge-iframe' },
    iframeTitle: { type: String, default: '' },
    onLogin: { type: Function, default: undefined },
    loadingDuration: { type: Number, default: 300 },
  },
  data() {
    return {
      handle: null as ReturnType<typeof createRouterSync> | null,
      isLoading: true,
    }
  },
  methods: {
    onIframeLoad(this: any, event: Event) {
      this.isLoading = false
      this.$emit('iframe-load', event)
    },
  },
  mounted() {
    const router = (this as any).$router
    if (!router) {
      console.warn('[vue-route-bridge] RouteBridge: no router found. Use createParentListener manually.')
      return
    }
    (this as any).handle = createRouterSync(router, {
      eventType: (this as any).eventType,
      prefix: (this as any).prefix,
      loginRouteNames: (this as any).loginRouteNames,
      stripQuery: (this as any).stripQuery,
      targetOrigin: (this as any).targetOrigin,
      onLogin: (this as any).onLogin,
    })
    ;(this as any).handle.onMessage((to: RouteSnapshot) => {
      (this as any).$emit('route-change', to)
    })
    ;(this as any).handle.start()
  },
  beforeDestroy() {
    (this as any).handle?.stop()
  },
  render(h: any) {
    ensureKeyframes()

    const isLoading = (this as any).isLoading
    const duration = (this as any).loadingDuration || 300
    const transition = `opacity ${duration}ms ease`

    const iframeStyle = {
      border: 'none', width: '100%', height: '100%',
      opacity: isLoading ? '0' : '1',
      transition,
    }

    const overlayStyle = isLoading
      ? { ...OVERLAY_STYLE, transition }
      : { ...OVERLAY_HIDDEN_STYLE, transition }

    const iframe = h('iframe', {
      attrs: {
        src: (this as any).src,
        class: (this as any).iframeClass,
        title: (this as any).iframeTitle,
        scrolling: 'no',
      },
      style: iframeStyle,
      on: { load: (this as any).onIframeLoad },
    })

    const loadingContent = (this as any).$slots.loading
      ? (this as any).$slots.loading
      : h('div', { style: SPINNER_STYLE })

    const overlay = h('div', { style: overlayStyle }, [loadingContent])

    return h('div', { style: CONTAINER_STYLE }, [iframe, overlay])
  },
}
