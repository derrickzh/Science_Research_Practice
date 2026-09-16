import React from 'react'

/**
 * Rack is designed for a 390×844 phone. On a wider screen we present it inside
 * a deliberate device frame with a short caption, so a desktop screen-recording
 * reads as an intentional product shot rather than a stretched web page.
 */
export default function PhoneFrame({ children }) {
  return (
    <div className="min-h-screen w-full bg-cream-200 bg-[radial-gradient(1100px_600px_at_15%_-10%,#FDFBF7_0%,rgba(253,251,247,0)_60%),radial-gradient(900px_500px_at_100%_110%,#E2D6C3_0%,rgba(226,214,195,0)_65%)]">
      <div className="mx-auto flex min-h-screen max-w-[1120px] items-center justify-center gap-14 px-0 py-0 lg:px-8 lg:py-6">
        <aside className="hidden max-w-[330px] flex-1 lg:block">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-yale/20 bg-yale-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-yale">
            Prototype
          </p>
          <h1 className="text-[46px] font-extrabold leading-[0.95] tracking-tight text-clay-700">
            Rack
          </h1>
          <p className="mt-3 text-[16px] font-bold leading-snug text-clay-500">
            Laundry in a residential college is not a hardware problem. It is a social one.
          </p>
          <p className="mt-3 text-[13.5px] font-semibold leading-relaxed text-clay-400">
            No machine here is wired up, and none needs to be. What nobody has built is the layer
            that makes it OK to move a stranger's clothes: stated permission, written instructions,
            and a way to say thank you.
          </p>
          <dl className="mt-6 space-y-3">
            {[
              ['Handoff preferences', 'Set once, when you start the load.'],
              ['Proximity-gated actions', 'Look from anywhere, act only in the room.'],
              ['Honest status', "No sensors — Rack's own record and student reports, side by side."],
              ['No punishment', 'Karma, a buttery, and nothing punitive anywhere.'],
            ].map(([t, d]) => (
              <div key={t} className="border-l-2 border-yale/25 pl-3">
                <dt className="text-[13px] font-extrabold text-clay-600">{t}</dt>
                <dd className="text-[12.5px] font-semibold text-clay-400">{d}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <div className="relative w-full shrink-0 sm:w-[390px]">
          <div className="relative mx-auto flex h-[100dvh] w-full flex-col overflow-hidden bg-cream-100 sm:h-[844px] sm:max-h-[calc(100vh-7rem)] sm:rounded-[2.75rem] sm:border-[10px] sm:border-clay-700 sm:shadow-lift">
            {children}
          </div>
          <p className="mt-3 hidden text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-clay-400 sm:block">
            390 × 844
          </p>
        </div>
      </div>
    </div>
  )
}
