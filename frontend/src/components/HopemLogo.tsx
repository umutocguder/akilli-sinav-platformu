// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.

import { useEffect, useRef } from 'react';

/** The 11Hopem logo. Its motion starts when it comes into view. */
export function HopemLogo({ ground, width = 116 }: { ground: 'dark' | 'light'; width?: number }) {
  const image = useRef<HTMLImageElement>(null)
  const file = `/11hopem-on-${ground}.svg`

  useEffect(() => {
    const logo = image.current
    if (!logo) return
    const show = () => { logo.style.visibility = '' }
    logo.style.visibility = 'hidden'
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      logo.onload = show
      logo.onerror = () => { logo.onerror = null; logo.src = file; show() }
      logo.src = `${file}?play`
    }, { threshold: 0.9 })
    observer.observe(logo)
    return () => { observer.disconnect(); show() }
  }, [file])

  return <img ref={image} src={file} alt="11Hopem" width={width} height={Math.round(width * 0.2062)} style={{ display: 'inline-block', verticalAlign: 'middle' }} />
}
