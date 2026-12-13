const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('api',Object.fromEntries(['folder','files','song','read','url','libLoad','libSave','save','open','confirm'].map(n=>[n,(...a)=>ipcRenderer.invoke(n,...a)])));
