export function startScrollReveal(root: ParentNode = document): () => void {
  if (!('IntersectionObserver' in window)) {
    root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((element) => element.classList.add('is-visible'))
    return () => undefined
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      const element = entry.target as HTMLElement
      element.classList.add('is-visible')
      observer.unobserve(element)
    })
  }, {
    root: null,
    rootMargin: '0px 0px -8% 0px',
    threshold: 0.12,
  })

  const observeElements = () => {
    root.querySelectorAll<HTMLElement>(
      '.page-heading, .table-card, .notifications-card, .messaging-panel, .plan-card, .stat-card, .chart-card, .card, .nexa-panel, .nexa-metric',
    ).forEach((element) => element.setAttribute('data-reveal', ''))
    root.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-visible)').forEach((element) => observer.observe(element))
  }

  observeElements()
  const mutationObserver = new MutationObserver(observeElements)
  mutationObserver.observe(document.body, { childList: true, subtree: true })

  return () => {
    observer.disconnect()
    mutationObserver.disconnect()
  }
}
