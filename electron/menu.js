'use strict';
/* Complete NIKA Hub application menu. Pure template builder so tests can
   verify every label, submenu, accelerator and checked state without
   launching Electron. main.js supplies real actions + live state. */
function buildMenuTemplate(state, actions) {
  state = state || {}; actions = actions || {};
  const a = (name) => actions[name] || (() => {});
  const theme = ['light','dark','system'].includes(state.theme) ? state.theme : 'system';
  const themeItem = (label, value) => ({
    label, type:'radio', checked: theme === value,
    click: () => a('setTheme')(value)
  });
  return [
    { label:'NIKA Hub', submenu:[
      { label:'About NIKA Hub', click:a('about') },
      { type:'separator' },
      { label:'Settings', accelerator:'CmdOrCtrl+,', click:a('settings') },
      { label:'Start with Windows', type:'checkbox', checked:!!state.startWithWindows,
        click:(item)=>a('setStartWithWindows')(!!(item&&item.checked)) },
      { type:'separator' },
      { label:'Restart Gateway', click:a('restartGateway') },
      { type:'separator' },
      { label:'Back Up Data', click:a('backup') },
      { label:'Restore Backup', click:a('restoreBackup') },
      { type:'separator' },
      { label:'Quit', accelerator:'CmdOrCtrl+Q', click:a('quit') }
    ]},
    { label:'Edit', submenu:[
      { label:'Undo', accelerator:'CmdOrCtrl+Z', role:'undo' },
      { label:'Redo', accelerator:'CmdOrCtrl+Shift+Z', role:'redo' },
      { type:'separator' },
      { label:'Cut', accelerator:'CmdOrCtrl+X', role:'cut' },
      { label:'Copy', accelerator:'CmdOrCtrl+C', role:'copy' },
      { label:'Paste', accelerator:'CmdOrCtrl+V', role:'paste' },
      { type:'separator' },
      { label:'Select All', accelerator:'CmdOrCtrl+A', role:'selectAll' }
    ]},
    { label:'Gateway', submenu:[
      { label:'Add Provider', accelerator:'CmdOrCtrl+Shift+P', click:a('addProvider') },
      { label:'Add Client', accelerator:'CmdOrCtrl+Shift+C', click:a('addClient') },
      { type:'separator' },
      { label:'Refresh Models', accelerator:'CmdOrCtrl+Shift+M', click:a('refreshModels') },
      { label:'Test Connections', accelerator:'CmdOrCtrl+Shift+T', click:a('testConnections') },
      { label:'Copy Endpoint', accelerator:'CmdOrCtrl+Shift+E', click:a('copyEndpoint') },
      { type:'separator' },
      { label:'Pause Brain', type:'checkbox', checked:!!state.brainPaused,
        click:(item)=>a('setBrainPaused')(!!(item&&item.checked)) }
    ]},
    { label:'View', submenu:[
      { label:'Overview', accelerator:'CmdOrCtrl+1', click:()=>a('navigate')('overview') },
      { label:'Live Traffic', accelerator:'CmdOrCtrl+2', click:()=>a('navigate')('traffic') },
      { label:'Activity Log', accelerator:'CmdOrCtrl+3', click:()=>a('navigate')('activity') },
      { type:'separator' },
      { label:'Toggle Sidebar', accelerator:'CmdOrCtrl+B', click:a('toggleSidebar') },
      { label:'Zoom', submenu:[
        { label:'Zoom In', accelerator:'CmdOrCtrl+Plus', role:'zoomIn' },
        { label:'Zoom Out', accelerator:'CmdOrCtrl+-', role:'zoomOut' },
        { type:'separator' },
        { label:'Reset Zoom', accelerator:'CmdOrCtrl+0', role:'resetZoom' }
      ]},
      { label:'Theme', submenu:[
        themeItem('Light','light'),
        themeItem('Dark','dark'),
        themeItem('System','system')
      ]},
      { type:'separator' },
      { label:'Reload', accelerator:'CmdOrCtrl+R', click:a('reload') }
    ]},
    { label:'Help', submenu:[
      { label:'User Guide', accelerator:'CmdOrCtrl+Shift+G', click:a('userGuide') },
      { label:'Tutorial', click:a('tutorial') },
      { label:'Keyboard Shortcuts', accelerator:'CmdOrCtrl+/', click:a('keyboardShortcuts') },
      { type:'separator' },
      { label:'Check for Updates', click:a('checkForUpdates') },
      { label:'Open Logs Folder', click:a('openLogsFolder') },
      { label:'Export Diagnostics', click:a('exportDiagnostics') },
      { type:'separator' },
      { label:'Report a Problem', click:a('reportProblem') }
    ]}
  ];
}
module.exports = { buildMenuTemplate };
