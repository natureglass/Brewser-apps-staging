const { app, BrowserWindow } = require("electron");

function createWindow() {
   const win = new BrowserWindow({

    width:1000,

    height:700,

    autoHideMenuBar:true,

    icon:"icon.ico"

});
    win.loadFile("index.html");
}

app.whenReady().then(createWindow);