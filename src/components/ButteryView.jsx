import React from 'react'
import { useApp } from '../context/AppContext.jsx'
import { BUTTERY_ITEMS } from '../data/seed.js'
import { agoText } from '../data/derive.js'
import { Card, SectionTitle } from './ui.jsx'

function ShopItem({ item }) {
  const { state, dispatch, me, now } = useApp()
  const redeemed = state.redeemed[item.id]
  const affordable = me.karma >= item.cost

  return (
    <Card
      className={[
        'flex flex-col overflow-hidden p-3 transition-all duration-300',
        redeemed ? 'border-emerald-300 bg-emerald-50' : affordable ? '' : 'opacity-70',
      ].join(' ')}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <span className="text-[26px] leading-none" aria-hidden="true">
          {item.emoji}
        </span>
        <span
          className={[
            'rounded-full px-2 py-[3px] font-mono text-[11px] font-extrabold tabular-nums',
            affordable || redeemed ? 'bg-yale text-white' : 'bg-cream-200 text-clay-400',
          ].join(' ')}
        >
          {item.cost}
        </span>
      </div>
      <p className="text-[13px] font-extrabold leading-tight text-clay-700">{item.name}</p>
      <p className="mt-0.5 flex-1 text-[10.5px] font-semibold leading-snug text-clay-400">{item.blurb}</p>

      {redeemed ? (
        <div className="mt-2 rounded-lg border border-emerald-300 bg-emerald-100 px-2 py-1.5 text-center">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-800">✓ Redeemed</p>
          <p className="font-mono text-[11px] font-extrabold text-emerald-900">{redeemed.code}</p>
          <p className="text-[9.5px] font-semibold text-emerald-700">{agoText(redeemed.at, now)}</p>
        </div>
      ) : (
        <button
          type="button"
          disabled={!affordable}
          data-testid={`redeem-${item.id}`}
          onClick={affordable ? () => dispatch({ type: 'REDEEM', itemId: item.id }) : undefined}
          title={affordable ? undefined : `Needs ${item.cost - me.karma} more karma`}
          className={[
            'mt-2 w-full rounded-lg px-2 py-2 text-[12.5px] font-extrabold transition-all duration-200',
            affordable
              ? 'bg-yale text-white hover:bg-yale-700 active:scale-[0.97]'
              : 'cursor-not-allowed border border-dashed border-clay-400/40 bg-cream-200/70 text-clay-400',
          ].join(' ')}
        >
          {affordable ? 'Redeem' : `${item.cost - me.karma} more`}
        </button>
      )}
    </Card>
  )
}

export default function ButteryView() {
  const { me, state } = useApp()
  const redeemedCount = Object.keys(state.redeemed).length

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 bg-yale px-4 py-3.5 text-white">
          <span className="text-3xl" aria-hidden="true">
            🍪
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.15em] text-white/55">
              Buttery · open 9pm – 1am
            </p>
            <p className="text-[17px] font-extrabold leading-tight">Spend your karma</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[24px] font-extrabold leading-none tabular-nums" data-testid="buttery-karma">
              {me.karma}
            </p>
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-white/55">points</p>
          </div>
        </div>
        <p className="px-4 py-2.5 text-[11.5px] font-semibold leading-relaxed text-clay-400">
          The college subsidizes the buttery; Rack just decides who gets a little of it. Redeem a
          code here, show it at the window.
        </p>
      </Card>

      <div>
        <SectionTitle hint={redeemedCount ? `${redeemedCount} redeemed` : 'tonight'}>Menu</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {BUTTERY_ITEMS.map((item) => (
            <ShopItem key={item.id} item={item} />
          ))}
        </div>
      </div>

      <p className="px-2 text-center text-[11px] font-semibold leading-relaxed text-clay-400">
        Karma is never deducted for leaving a load late. The only way to lose points is a handoff the
        owner says was done wrong — and that stays between you and the app.
      </p>
    </div>
  )
}
