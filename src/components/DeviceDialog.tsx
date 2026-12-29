import { useRef, useState } from 'react';
import { Cpu, X } from 'lucide-react';
import { privateIp } from '../presentation.ts';

interface Props {
  active: boolean;
  onConnect: (ip: string) => void;
}

export default function DeviceDialog({ active, onConnect }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState('');
  const ip = draft.trim();
  const valid = privateIp(ip);
  return (
    <>
      <button
        aria-pressed={active}
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(localStorage.getItem('esp32ip') || '');
          dialog.current?.showModal();
        }}
      >
        <Cpu />
        ESP32-S3
      </button>
      <dialog ref={dialog} aria-labelledby="setup">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid) return;
            localStorage.setItem('esp32ip', ip);
            onConnect(ip);
            dialog.current?.close();
          }}
        >
          <div className="panelHead">
            <h2 id="setup">
              <Cpu />
              Connect ESP32-S3
            </h2>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          <p>
            Enter the relay IP printed in the serial monitor. Open this dashboard over HTTP on the
            same trusted Wi-Fi network.
          </p>
          <label htmlFor="ip">Board IPv4 address</label>
          <input
            id="ip"
            autoFocus
            required
            placeholder="192.168.1.58"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          {ip && !valid && <small>Use a private IPv4 address without a port or scheme.</small>}
          <button type="submit" disabled={!valid}>
            Connect
          </button>
        </form>
      </dialog>
    </>
  );
}
