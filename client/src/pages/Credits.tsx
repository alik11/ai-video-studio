import { useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { api, COST_LABELS } from '../api';
import { useAuth } from '../auth';
import { PageHeader } from '../components/video';

type LedgerRow = { delta: number; reason: string; created_at: string };

export default function Credits() {
  const { user, refresh } = useAuth();
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    refresh();
    api<{ ledger: LedgerRow[] }>('/api/credits')
      .then((d) => setLedger(d.ledger))
      .catch((e) => setError((e as Error).message));
  }, []);

  return (
    <div className="page">
      <PageHeader title="Kredi Bakiyem" subtitle="Kredi harcamaları ve iadeler burada görünür." />
      <div className="stat-row">
        <div className="stat-card accent">
          <Coins size={22} />
          <span>Mevcut bakiye</span>
          <strong>{user?.credits ?? 0}</strong>
        </div>
        <div className="stat-card">
          <span>Üyelik</span>
          <strong>{user?.plan === 'premium' ? 'Premium' : 'Ücretsiz'}</strong>
          <p className="muted">Premium altyapısı hazır; ödeme sağlayıcısı bağlanınca etkinleşir.</p>
        </div>
      </div>

      <div className="card">
        <h3>Üretim maliyetleri</h3>
        <div className="cost-grid">
          {Object.entries(COST_LABELS).map(([type, cost]) => (
            <div key={type} className="cost">
              <span>{{ text: 'Metinden Video', image: 'Fotoğraftan Video', talking: 'Konuşan Portre', social: 'Sosyal Medya' }[type]}</span>
              <strong>{cost} kredi</strong>
            </div>
          ))}
        </div>
        <p className="muted">Başarısız üretimlerde kredi otomatik iade edilir.</p>
      </div>

      <div className="card">
        <h3>Hareketler</h3>
        {error && <div className="notice error">{error}</div>}
        {!ledger.length ? <p className="muted">Henüz hareket yok.</p> : (
          <div className="ledger">
            {ledger.map((row, i) => (
              <div className="ledger-row" key={i}>
                <div>
                  <strong>{row.reason}</strong>
                  <div className="muted">{new Date(row.created_at).toLocaleString('tr-TR')}</div>
                </div>
                <span className={row.delta > 0 ? 'plus' : 'minus'}>{row.delta > 0 ? '+' : ''}{row.delta}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
