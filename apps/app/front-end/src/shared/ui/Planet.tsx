export function Planet({ small = false }: { small?: boolean }) {
  return (
    <div className={`planet-scene ${small ? 'small' : ''}`} aria-hidden="true">
      <span className="star star-one">✦</span>
      <span className="star star-two">✧</span>
      <div className="planet">
        <div className="planet-ring" />
      </div>
      <span className="star star-three">✦</span>
    </div>
  )
}
