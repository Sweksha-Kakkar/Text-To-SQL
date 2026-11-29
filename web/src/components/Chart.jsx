import { useEffect, useMemo, useRef, useState } from 'react'
import { chartSpec, formatCell, shortNumber } from '../lib/format.js'

const MAX_BARS = 15

function Bars({ points, measure }) {
  const shown = points.slice(0, MAX_BARS)
  const max = Math.max(...shown.map((p) => Math.abs(p.value)), 1e-9)
  return (
    <div className="bars">
      {shown.map((p) => (
        <div className="bar-line" key={p.label} title={`${p.label}: ${formatCell(p.value, measure)}`}>
          <span className="bar-name">{p.label}</span>
          <span className="bar-area">
            <span className={`bar-fill ${p.value < 0 ? 'negative' : ''}`} style={{ width: `${(Math.abs(p.value) / max) * 100}%` }} />
          </span>
          <span className="bar-value">{formatCell(p.value, measure)}</span>
        </div>
      ))}
    </div>
  )
}

function Line({ points, measure }) {
  const box = useRef(null)
  const [width, setWidth] = useState(640)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const height = 250
  const pad = { left: 52, right: 14, top: 14, bottom: 30 }
  const values = points.map((p) => p.value)
  let low = Math.min(...values)
  let high = Math.max(...values)
  if (low > 0 && low < (high - low) * 1.5) low = 0 // start at zero when it costs little detail
  if (high === low) high = low + 1
  const x = (i) => pad.left + (i / (points.length - 1)) * (width - pad.left - pad.right)
  const y = (v) => pad.top + (1 - (v - low) / (high - low)) * (height - pad.top - pad.bottom)
  const ticks = [0, 1, 2, 3].map((i) => low + ((high - low) * i) / 3)
  const every = Math.max(1, Math.ceil(points.length / Math.floor((width - pad.left) / 90)))

  const move = (e) => {
    const left = e.clientX - box.current.getBoundingClientRect().left
    const i = Math.round(((left - pad.left) / (width - pad.left - pad.right)) * (points.length - 1))
    setHover(Math.min(points.length - 1, Math.max(0, i)))
  }

  return (
    <div className="line-chart" ref={box}>
      <svg width={width} height={height} onPointerMove={move} onPointerLeave={() => setHover(null)}
        role="img" aria-label={`${measure}: ${points[0].label} – ${points[points.length - 1].label}`}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="gridline" x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} />
            <text className="axis" x={pad.left - 8} y={y(tick) + 4} textAnchor="end">{shortNumber(tick)}</text>
          </g>
        ))}
        {points.map((p, i) => (i % every === 0 ? (
          <text className="axis" key={p.label} x={x(i)} y={height - 8}
            textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{p.label.slice(0, 10)}</text>
        ) : null))}
        {hover !== null && <line className="crosshair" x1={x(hover)} x2={x(hover)} y1={pad.top} y2={height - pad.bottom} />}
        <polyline className="series" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => (points.length <= 40 || i === hover ? (
          <circle className="marker" key={p.label} cx={x(i)} cy={y(p.value)} r={i === hover ? 5.5 : 4} />
        ) : null))}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: Math.min(width - 160, Math.max(0, x(hover) - 75)) }}>
          <small>{points[hover].label}</small>
          <strong>{formatCell(points[hover].value, measure)}</strong>
        </div>
      )}
    </div>
  )
}

export default function Chart({ table, t }) {
  const spec = useMemo(() => chartSpec(table), [table])
  const [choice, setChoice] = useState(0)
  if (!spec) return null
  const measure = spec.measures[choice] || spec.measures[0]
  const points = table.rows
    .map((r) => ({ label: String(r[spec.label.i]), value: r[measure.i] }))
    .filter((p) => typeof p.value === 'number')
  if (points.length < 2) return null
  if (spec.type === 'line') points.sort((a, b) => a.label.localeCompare(b.label))
  return (
    <div className="panel chart">
      <div className="chart-head">
        <h4>{measure.name} · {spec.label.name}</h4>
        {spec.measures.length > 1 && (
          <label className="chart-pick">
            {t.ask.show}
            <select value={choice} onChange={(e) => setChoice(Number(e.target.value))}>
              {spec.measures.map((m, i) => <option key={m.name} value={i}>{m.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {spec.type === 'line' ? <Line points={points} measure={measure.name} /> : <Bars points={points} measure={measure.name} />}
      {spec.type === 'bar' && points.length > MAX_BARS && (
        <p className="note">{t.ask.chartFirst.replace('{n}', MAX_BARS).replace('{total}', points.length)}</p>
      )}
    </div>
  )
}
