import {useId,useState,useSyncExternalStore} from 'react'
import {ArrowUpRight,Check,ChevronDown,Copy,FolderOpen,HardDrive,Laptop,Power,ShieldCheck,Terminal,AppWindow,CalendarDays,CheckSquare,History,House,Settings} from 'lucide-react'
import {Card} from '../../components/ui/card'
import {desktop} from '../../lib/db'
import './startup.css'

const localUrl='http://127.0.0.1:4173/'
const windowsStart='.\\scripts\\install.ps1'
const windowsStop='.\\scripts\\uninstall.ps1'
const displayMode='(display-mode: standalone)'
const readStandalone=()=>window.matchMedia(displayMode).matches
function subscribeStandalone(update:()=>void){
  const mode=window.matchMedia(displayMode)
  mode.addEventListener('change',update)
  return ()=>mode.removeEventListener('change',update)
}

export function Startup(){
  const id=useId()
  const [mode,setMode]=useState<'manual'|'login'>('manual')
  const [browser,chooseBrowser]=useState<'Edge'|'Chrome'>('Edge')
  const [copied,setCopied]=useState('')
  const [notice,setNotice]=useState('')
  const standalone=useSyncExternalStore(subscribeStandalone,readStandalone,()=>false)
  const daily=window.location.origin===new URL(localUrl).origin
  const windows=/^Win/i.test(navigator.platform)

  async function copy(command:string,label:string){
    try{
      await navigator.clipboard.writeText(command)
      setCopied(command)
      setNotice(label+' copied.')
    }catch{
      setCopied('')
      setNotice('Could not copy automatically. Select the command and copy it.')
    }
  }
  function command(value:string,label:string){
    return <div className="startup-command">
      <code>{value}</code>
      <button type="button" aria-label={'Copy '+label} onClick={()=>{void copy(value,label)}}>
        {copied===value?<Check size={15} aria-hidden="true"/>:<Copy size={15} aria-hidden="true"/>}
        {copied===value?'Copied':'Copy'}
      </button>
    </div>
  }
  if(desktop)return <Card className="startup-guide">
    <div className="startup-hero">
      <div className="startup-hero-icon"><AppWindow size={23} aria-hidden="true"/></div>
      <div><h2>Windows desktop startup</h2><p>Open the vOS executable from File Explorer. No browser or local server is needed.</p></div>
      <span className="startup-status"><i aria-hidden="true"/>Windows executable</span>
    </div>
    <section className="startup-install">
      <h3>Open and update vOS</h3>
      <p>This Windows test build does not start automatically at sign-in. Close vOS before opening a newer executable from the project.</p>
    </section>
    <p className="startup-data"><ShieldCheck size={17} aria-hidden="true"/>Desktop records live in a local SQLite database and do not sync with the web app. Back up here before updating.</p>
  </Card>

  return <Card className="startup-guide">
    <div className="startup-hero">
      <div className="startup-hero-icon"><Laptop size={23} aria-hidden="true"/></div>
      <div>
        <h2>{windows?'Windows startup':'Web app startup'}</h2>
        <p>Choose how the local server starts. Then open vOS in a browser tab or install it as a separate app window.</p>
      </div>
      <span className="startup-status"><i aria-hidden="true"/>{standalone?'App window':'Browser tab'}</span>
    </div>

    <p className="startup-data"><AppWindow size={17} aria-hidden="true"/>The web app works on Windows, macOS and Linux. The separate desktop executable is Windows-only and does not sync with this browser.</p>
    {!daily&&<p className="startup-warning"><HardDrive size={16} aria-hidden="true"/>
      This is not the daily-use address. The browser keeps separate records here. Use a JSON backup to transfer records when needed.
    </p>}

    {windows&&<div className="startup-modes" role="group" aria-label="How to start the server">
      <button type="button" aria-labelledby={id+'-manual'} aria-describedby={id+'-manual-info'}
        aria-pressed={mode==='manual'} onClick={()=>setMode('manual')}>
        <Terminal size={20} aria-hidden="true"/>
        <span><strong id={id+'-manual'}>Start manually</strong><small id={id+'-manual-info'}>Run it when you need it.</small></span>
      </button>
      <button type="button" aria-labelledby={id+'-login'} aria-describedby={id+'-login-info'}
        aria-pressed={mode==='login'} onClick={()=>setMode('login')}>
        <Power size={20} aria-hidden="true"/>
        <span><strong id={id+'-login'}>Start at Windows sign-in</strong><small id={id+'-login-info'}>Let Windows start the local server.</small></span>
      </button>
    </div>}

    <ol className="startup-steps">
      <li>
        <span className="startup-number" aria-hidden="true">1</span>
        <div>
          <h3>Build the app</h3>
          <p>Open {windows?'PowerShell':'a terminal'} in the Dashboard project folder. On a fresh checkout, install Node.js, then install the project dependencies.</p>
          {command('npm ci','dependency install command')}
          <p>Build before the first run or after an update. Reinstall dependencies if the lockfile changed.</p>
          {command('npm run build','build command')}
        </div>
      </li>
      <li>
        <span className="startup-number" aria-hidden="true">2</span>
        <div>
          <h3>{mode==='login'?'Enable server startup at sign-in':'Start the local server'}</h3>
          <p>{mode==='login'
            ?'Stop any manually started server first. Run this once to register and start the server for your Windows account. It does not open a browser.'
            :'Run this in the project folder and leave the terminal open while using vOS.'}</p>
          {mode==='login'?command(windowsStart,'Windows startup command'):command('npm start','manual start command')}
        </div>
      </li>
      <li>
        <span className="startup-number" aria-hidden="true">3</span>
        <div>
          <h3>Open vOS</h3>
          <p>Use the same Edge or Chrome profile and address every time to see the same local data.</p>
          {command(localUrl,'daily-use address')}
          {!daily&&<a className="startup-open" href={localUrl} target="_blank" rel="noopener noreferrer">
            Open daily-use address <ArrowUpRight size={14} aria-hidden="true"/>
          </a>}
        </div>
      </li>
    </ol>

    <section className="startup-install" aria-label="Browser app install">
      <div className="startup-section-title"><AppWindow size={19} aria-hidden="true"/><div>
        <h3>Install the app window</h3>
        <p>Optional. This gives vOS its own window and shortcut; it doesn’t change your server startup settings.</p>
      </div></div>
      {standalone?<p className="startup-confirm"><Check size={16} aria-hidden="true"/>This session is already running in a standalone app window.</p>:<>
        <div className="startup-browser" role="group" aria-label="Browser install instructions">
          {(['Edge','Chrome'] as const).map(name=><button key={name} type="button" aria-pressed={browser===name} onClick={()=>chooseBrowser(name)}>{name}</button>)}
        </div>
        <div className="startup-path" aria-label={browser+' install path'}>
          {(browser==='Edge'?['Settings and more','More tools','Apps','Install this site as an app']:
            ['More','Cast, save, and share','Install page as app']).map(step=><span key={step}>{step}</span>)}
        </div>
      </>}
    </section>

    <details className="startup-details">
      <summary><AppWindow size={16} aria-hidden="true"/>See a new build<ChevronDown size={15} aria-hidden="true"/></summary>
      <p>After the build succeeds, make sure the local server is running. In the same browser profile and at the same address, press Ctrl+Shift+R. If you use the app window, close and reopen it. Do not clear site data; that can erase your records.</p>
    </details>
    {windows&&<details className="startup-details">
      <summary><FolderOpen size={16} aria-hidden="true"/>Disable Windows login startup<ChevronDown size={15} aria-hidden="true"/></summary>
      <p>Run this from the same project folder if its login task is registered. It stops and removes that Windows task without erasing browser records.</p>
      {command(windowsStop,'remove Windows startup command')}
    </details>}
    <details className="startup-details startup-explore">
      <summary><House size={16} aria-hidden="true"/>Explore vOS<ChevronDown size={15} aria-hidden="true"/></summary>
      <div className="startup-explore-grid">
        {[
          {title:'Home',icon:House,text:'Pin the tasks you want to focus on, start a timer, or open Edit layout to arrange your cards.'},
          {title:'Tasks',icon:CheckSquare,text:'Use Quick add to capture a task. Choose a work area, filter the list, or move tasks between stages in Board view.'},
          {title:'Calendar',icon:CalendarDays,text:'Select a date to open its agenda. Add a task for that day, or use the schedule or move action to set a new date and time.'},
          {title:'History',icon:History,text:'Browse completed tasks by day. Use the date range and search to find a specific completion.'},
          {title:'Settings',icon:Settings,text:'Set your default task options, weekly goal, and appearance. Use Backup to export your records before a restore.'},
        ].map(({title,icon:Icon,text})=><section key={title}>
          <Icon size={16} aria-hidden="true"/><div><h3>{title}</h3><p>{text}</p></div>
        </section>)}
      </div>
    </details>
    <p className="startup-data"><ShieldCheck size={17} aria-hidden="true"/>
      Your records stay in your browser profile. This guide does not run commands.
    </p>
    <p className="startup-notice" role="status">{notice}</p>
  </Card>
}
