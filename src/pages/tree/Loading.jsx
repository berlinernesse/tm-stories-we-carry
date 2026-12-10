import React from 'react';
import './loading.css';

// Loading screen for A Festive Reprise: a softly breathing star over a thin
// gold progress line. `progress` is 0–1; leave it out while the code itself
// is still downloading and the line creeps on its own.
export default function Loading({progress, leaving = false}) {
  const known = typeof progress === 'number';
  return <div className={`lt-loading ${leaving ? 'is-leaving' : ''}`} role="status" aria-label="Loading">
    <svg className="lt-loading-star" viewBox="-50 -50 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="lt-loading-glow">
          <stop offset="0" stopColor="#ffe9b0" stopOpacity=".55"/>
          <stop offset="1" stopColor="#ffe9b0" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <circle r="48" fill="url(#lt-loading-glow)"/>
      <path d="M0-30 6-8 28-8 10 5 17 27 0 13-17 27-10 5-28-8-6-8Z" fill="#f3cd7c"/>
    </svg>
    <div className={`lt-loading-line ${known ? '' : 'is-creeping'}`}>
      <i style={known ? {transform: `scaleX(${0.12 + progress * 0.88})`} : undefined}/>
    </div>
    <span className="lt-loading-label">{known && progress >= 1 ? 'Ready' : 'Decorating the tree…'}</span>
  </div>;
}
