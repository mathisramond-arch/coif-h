import { photoUrl } from '@/lib/types';

/** Photo d'un barbier, ou son monogramme s'il n'en a pas encore. */
export function Pic({ name, path }: { name: string; path?: string }) {
  if (path) return <img src={photoUrl(path)} alt={`Photo de ${name}`} />;
  return <div className="mono"><span>{(name || '?').trim()[0] || '?'}</span></div>;
}
