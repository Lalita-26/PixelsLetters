import { palettes } from './content.js';

export default function Envelope({ colour }) {
  const [paper, fold, ink] = palettes[colour] ?? palettes.cream;
  return (
    <span className="envelope" aria-hidden="true" style={{ '--paper': paper, '--fold': fold, '--seal': ink }}>
      <span className="envelope-front" />
      <span className="envelope-flap" />
      <span className="envelope-seal">♥</span>
    </span>
  );
}
