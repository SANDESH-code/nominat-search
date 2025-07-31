import React, { useState } from 'react';
import './App.css';
import Sidebar from './components/Sidebar';
import MapView from './components/MapView';

function App() {
  const [showSidebar, setShowSidebar] = useState(true);

  return (
    <div className="app">
      {showSidebar && <Sidebar />}
      <div className="main">
        <header>
          <button onClick={() => setShowSidebar(!showSidebar)} className="toggle-btn">
            {showSidebar ? '←' : '→'}
          </button>
          My Map App
        </header>
        <MapView />
      </div>
    </div>
  );
}

export default App;
