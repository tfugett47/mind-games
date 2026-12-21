import { ArrowLeft, Award, LogOut, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorNotice, ResultContent } from '../components/Ui';
import { SandboxedGame, type SandboxHandle } from '../runtime/SandboxedGame';
import { useApp } from '../state/AppContext';
import type { GameResult, RuntimeError, RuntimeState, StoredResult } from '../types/game';

export function GamePlayerPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { getInstalled, results, recordResult, markPlayed, preferences, updatePreferences, setActiveGame } = useApp();
  const game = getInstalled(id);
  const runtime = useRef<SandboxHandle>(null);
  const [state, setState] = useState<RuntimeState>('loading');
  const [runtimeKey, setRuntimeKey] = useState(0);
  const [result, setResult] = useState<StoredResult>();
  const [previousBest, setPreviousBest] = useState<StoredResult>();
  const [error, setError] = useState<RuntimeError>();
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  useEffect(() => {
    if (!game) return;
    setActiveGame(id);
    return () => setActiveGame(undefined);
  }, [id]);

  useEffect(() => {
    if (state !== 'ready' || !game) return;
    runtime.current?.start().then(() => markPlayed(id)).catch((caught) => setError({ code: 'GAME_ERROR', message: caught instanceof Error ? caught.message : 'The game could not start.' }));
  }, [state]);

  useEffect(() => {
    function visibility() {
      if (document.hidden && state === 'running') void runtime.current?.pause();
    }
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, [state]);

  if (!game) return <div className="player-missing"><ErrorNotice title="Installed package not found">The game may have been uninstalled from another tab.</ErrorNotice><Link className="button button-primary" to="/library">Return to library</Link></div>;

  function bestBefore(candidate: GameResult): StoredResult | undefined {
    const mode = candidate.mode ?? 'standard';
    return results.filter((entry) => entry.gameId === id && (entry.result.mode ?? 'standard') === mode && entry.scoreRevision === game?.manifest.score?.revision && entry.result.score).sort((a, b) => {
      const difference = (a.result.score?.value ?? 0) - (b.result.score?.value ?? 0);
      return game?.manifest.score?.higherIsBetter ? -difference : difference;
    })[0];
  }

  function completed(value: GameResult, metadata: { attemptId: string; sessionId: string; startedAt: string }) {
    if (!game) return;
    setPreviousBest(bestBefore(value));
    const stored = recordResult(game, metadata.sessionId, metadata.attemptId, metadata.startedAt, value);
    setResult(stored);
  }

  function failed(value: RuntimeError) {
    setError(value);
  }

  async function exit() {
    await runtime.current?.exit();
    navigate(`/game/${encodeURIComponent(id)}`);
  }

  async function restart() {
    setResult(undefined);
    setPreviousBest(undefined);
    setError(undefined);
    await runtime.current?.restart();
    markPlayed(id);
  }

  const isNewBest = Boolean(result?.result.score && (!previousBest?.result.score || (game.manifest.score?.higherIsBetter
    ? result.result.score.value > previousBest.result.score.value
    : result.result.score.value < previousBest.result.score.value)));

  return <div className="player-page">
    <header className="player-header"><button className="icon-button" onClick={() => void exit()} aria-label="Exit game"><ArrowLeft /></button><div><strong>{game.manifest.name}</strong><span>{state === 'running' ? 'Playing' : state === 'paused' ? 'Paused' : state === 'completed' ? 'Round complete' : 'Sandboxed session'} · v{game.manifest.version}</span></div><div className="player-actions"><button className="icon-button" onClick={() => updatePreferences({ audioEnabled: !preferences.audioEnabled })} aria-label={preferences.audioEnabled ? 'Mute game audio' : 'Enable game audio'}>{preferences.audioEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>{state === 'running' && <button className="button button-secondary" onClick={() => void runtime.current?.pause()}><Pause size={17} />Pause</button>}{['running', 'paused'].includes(state) && <button className="button button-secondary" onClick={() => void restart()}><RotateCcw size={17} />Restart</button>}</div></header>
    <main className="player-stage">
      <SandboxedGame key={runtimeKey} ref={runtime} package={game} installationId={game.installationId} granted={game.granted} colorScheme={preferences.theme} reducedMotion={reducedMotion} audioEnabled={preferences.audioEnabled} onStateChange={setState} onComplete={completed} onError={failed} />
      {state === 'loading' && <div className="runtime-overlay"><span className="spinner" /><strong>Loading installed package</strong><span>Verifying an isolated, offline session</span></div>}
      {state === 'paused' && <div className="runtime-overlay pause-overlay"><Pause size={36} /><h2>Game paused</h2><p>Timers and simulation are stopped. Paused time does not count.</p><button className="button button-primary" onClick={() => void runtime.current?.resume()}><Play size={18} />Resume</button><button className="button button-secondary" onClick={() => void exit()}><LogOut size={18} />Exit to details</button></div>}
      {error && <div className="runtime-overlay"><ErrorNotice title={error.code}>{error.message}</ErrorNotice><div className="overlay-actions"><button className="button button-primary" onClick={() => { setError(undefined); setResult(undefined); setRuntimeKey((key) => key + 1); }}>Retry load</button><button className="button button-secondary" onClick={() => navigate(`/game/${encodeURIComponent(id)}`)}>Exit to details</button></div></div>}
      {state === 'completed' && result && <div className="runtime-overlay results-overlay"><div className="round-results"><div className="results-heading"><div><p className="eyebrow">ROUND COMPLETE</p><h2>{game.manifest.name}</h2></div>{isNewBest && <span className="new-best"><Award size={18} />New personal best</span>}</div><ResultContent result={result.result} manifest={game.manifest} />{previousBest?.result.score && <p className="best-comparison">{isNewBest ? `Previous best: ${previousBest.result.score.value.toLocaleString()}` : `Personal best: ${previousBest.result.score.value.toLocaleString()}`} {game.manifest.score?.unit}</p>}<div className="results-actions"><button className="button button-primary" onClick={() => void restart()}><RotateCcw size={18} />Play again</button><button className="button button-secondary" onClick={() => navigate(`/game/${encodeURIComponent(id)}`)}>Back to game details</button></div><p className="results-local">Saved locally · Game {result.gameVersion} · Score revision {result.scoreRevision ?? 'not applicable'}</p></div></div>}
    </main>
  </div>;
}
