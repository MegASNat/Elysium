import { SkyScene } from './sky/SkyScene'
import { CheckIn } from './checkin/CheckIn'

/**
 * App shell. Today: sky + check-in. Next milestone: a `view` state that
 * switches from the check-in to the 3D room (see docs/PRD.md, Milestone 2).
 */
export default function App() {
  return (
    <>
      <SkyScene />
      <main className="stage">
        <CheckIn />
      </main>
    </>
  )
}
