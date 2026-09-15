import React, { useEffect, useRef } from 'react'
import { useApp } from './context/AppContext.jsx'
import PhoneFrame from './components/PhoneFrame.jsx'
import Header from './components/Header.jsx'
import TabBar from './components/TabBar.jsx'
import Toasts from './components/Toasts.jsx'
import RoomView from './components/RoomView.jsx'
import MyLaundryView from './components/MyLaundryView.jsx'
import HelpOutView from './components/HelpOutView.jsx'
import StandingsView from './components/StandingsView.jsx'
import ButteryView from './components/ButteryView.jsx'
import MachineSheet from './components/MachineSheet.jsx'
import FlowModal from './components/FlowModal.jsx'
import SettingsModal from './components/SettingsModal.jsx'

const VIEWS = {
  room: RoomView,
  mine: MyLaundryView,
  help: HelpOutView,
  standings: StandingsView,
  buttery: ButteryView,
}

export default function App() {
  const { state } = useApp()
  const View = VIEWS[state.tab] || RoomView
  const scrollRef = useRef(null)

  // Each tab starts at the top, the way a native tab switch would.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [state.tab])

  return (
    <PhoneFrame>
      <Header />

      <main ref={scrollRef} className="no-scrollbar flex-1 overflow-y-auto overflow-x-hidden" data-testid="main-scroll">
        <div key={state.tab} className="animate-fade-in">
          <View />
        </div>
      </main>

      <TabBar />

      <Toasts />
      <MachineSheet />
      <FlowModal />
      <SettingsModal />
    </PhoneFrame>
  )
}
