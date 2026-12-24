// Main-world probe script for StackWink.
// Reads own properties on window / matched DOM elements on demand without modifying the DOM.
(() => {
  const SAFE_PROP = /^[A-Za-z_$][A-Za-z0-9_$]*$/
  const BLOCKED = new Set(['__proto__', 'prototype', 'constructor'])
  const MAX_STRING = 128
  const hasOwn = Object.prototype.hasOwnProperty

  function toScalar(value) {
    if (typeof value === 'string') return value.length > MAX_STRING ? value.slice(0, MAX_STRING) : value
    if (typeof value === 'number' && Number.isFinite(value)) return value
    return true
  }

  function readOwnChain(root, chain) {
    const parts = chain.split('.')
    if (parts.length > 8) return undefined
    let current = root
    for (const part of parts) {
      if (!part || BLOCKED.has(part) || !SAFE_PROP.test(part)) return undefined
      if (!current || (typeof current !== 'object' && typeof current !== 'function')) return undefined
      let desc
      try {
        desc = Object.getOwnPropertyDescriptor(current, part)
      } catch {
        return undefined
      }
      if (!desc) return undefined
      try {
        current = hasOwn.call(desc, 'value') ? desc.value : current[part]
      } catch {
        return undefined
      }
      if (current === undefined || current === null) return undefined
    }
    return current
  }

  function probeJs(jsProbes) {
    const results = []
    if (!Array.isArray(jsProbes)) return results
    for (const item of jsProbes) {
      if (!item || typeof item.name !== 'string' || !Array.isArray(item.chains)) continue
      for (const chain of item.chains) {
        if (typeof chain !== 'string') continue
        try {
          const val = readOwnChain(window, chain)
          if (val !== undefined && val !== false && val !== '') {
            results.push({ name: item.name, chain, value: toScalar(val) })
          }
        } catch {
          // Ignore throwing getters or restricted objects.
        }
      }
    }
    return results
  }

  function probeDomProps(domProps) {
    const results = []
    if (!Array.isArray(domProps)) return results
    for (const item of domProps) {
      if (!item || typeof item.name !== 'string' || typeof item.selector !== 'string') continue
      let nodes
      try {
        nodes = document.querySelectorAll(item.selector)
      } catch {
        continue
      }
      if (!nodes.length) continue
      const limit = Math.min(nodes.length, 20)
      for (const prop of item.props || []) {
        if (typeof prop !== 'string') continue
        for (let i = 0; i < limit; i++) {
          try {
            const val = readOwnChain(nodes[i], prop)
            if (val !== undefined && val !== false && val !== '') {
              results.push({ name: item.name, selector: item.selector, property: prop, value: toScalar(val) })
              break
            }
          } catch {
            // Skip throwing property descriptors.
          }
        }
      }
    }
    return results
  }

  document.addEventListener('stackwink:probe', event => {
    const detail = event?.detail
    if (!detail || typeof detail.id !== 'string') return
    const js = probeJs(detail.jsProbes)
    const dom = probeDomProps(detail.domProps)
    document.dispatchEvent(new CustomEvent('stackwink:probe-result', {
      detail: { id: detail.id, js, dom },
    }))
  })
})()
