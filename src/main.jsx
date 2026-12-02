import React from 'react';
import ReactDOM from 'react-dom/client';

// Bundle UI + all 12 handwriting fonts locally so they work instantly online & offline
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';

import '@fontsource/caveat/400.css';
import '@fontsource/caveat/600.css';
import '@fontsource/caveat/700.css';
import '@fontsource/kalam/300.css';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import '@fontsource/patrick-hand/400.css';
import '@fontsource/indie-flower/400.css';
import '@fontsource/architects-daughter/400.css';
import '@fontsource/shadows-into-light/400.css';
import '@fontsource/gloria-hallelujah/400.css';
import '@fontsource/dancing-script/500.css';
import '@fontsource/dancing-script/600.css';
import '@fontsource/dancing-script/700.css';
import '@fontsource/homemade-apple/400.css';
import '@fontsource/reenie-beanie/400.css';
import '@fontsource/nothing-you-could-do/400.css';
import '@fontsource/covered-by-your-grace/400.css';

import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
