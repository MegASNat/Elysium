import { useState } from 'react'
import { ROOM_STYLES, saveRoomStyle, type RoomStyleId } from '../house/rooms'
import Room from './Room'

/** The 3D room plus a small, quiet overlay: back to the house and a style switch. */
export function RoomScreen({ initialStyle, onBack }: { initialStyle: RoomStyleId; onBack: () => void }) {
  const [style, setStyle] = useState(initialStyle)
  return (
    <div className="room-screen">
      {/* key: remount per style so materials rebuild cleanly */}
      <Room key={style} style={style} />
      <div className="room-ui">
        <button className="room-ui__btn" onClick={onBack}>
          ← House
        </button>
        <div className="room-ui__styles" role="radiogroup" aria-label="Room style">
          {ROOM_STYLES.map((s) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={style === s.id}
              className={`room-ui__btn ${style === s.id ? 'is-selected' : ''}`}
              onClick={() => {
                setStyle(s.id)
                saveRoomStyle(s.id)
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>
      <p className="room-hint">Drag to look around · scroll to zoom · tap the lamp</p>
    </div>
  )
}

export default RoomScreen
