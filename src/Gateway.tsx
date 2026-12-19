import { useEffect, useState } from 'react';
import { ShieldCheck, LockKeyhole } from 'lucide-react';
import { guest } from './db';
interface Status {
  enabled: boolean;
  secret: boolean;
  switchOn: boolean;
  billing: string;
  model: string | null;
  textModel: string | null;
  text: boolean;
}
export function useGateway() {
  const [gateway, set] = useState<Status | null | undefined>();
  useEffect(() => {
    if (guest) { set(null); return; }
    let active = true;
    fetch('/api/status', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (active) set(data);
      })
      .catch(() => {
        if (active) set(null);
      });
    return () => {
      active = false;
    };
  }, []);
  return gateway;
}
export function GatewayStatus({ zh }: { zh: boolean }) {
  const g = useGateway();
  const [result, setResult] = useState(''),
    [busy, setBusy] = useState(false);
  const t = (en: string, cn: string) => (zh ? cn : en);
  if (!g)
    return (
      <p role="status">
        {g === null
          ? t(
              'Gateway unavailable · local practice only',
              '网关未连接 · 仅本地练习',
            )
          : t('Checking gateway…', '检查网关中…')}
      </p>
    );
  const free = g.billing === 'operator-verified-free';
  async function run(voice: boolean) {
    setBusy(true);
    try {
      const { benchmark } = await import('./diagnostics');
      setResult(await benchmark(voice, setResult, zh));
    } catch {
      setResult(
        t('Test failed. No automatic retry.', '验证失败，未自动重试。'),
      );
    } finally {
      setBusy(false);
    }
  }
  async function check() {
    setBusy(true);
    try {
      const r = await fetch('/api/models', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
      });
      const data = await r.json();
      if (!r.ok) {
        setResult(data.error);
        return;
      }
      const models = data.models.filter((m: { id: string }) =>
        /live|flash|audio|hydrogen/i.test(m.id),
      );
      setResult(
        (data.partial ? t('Partial list · ', '部分列表 · ') : '') +
          (models
            .map(
              (m: { id: string; methods: string[] }) =>
                m.id + ' · ' + m.methods.join(', '),
            )
            .join('\n') || t('No matching models', '未找到匹配的模型')),
      );
    } catch {
      setResult(t('Listing unavailable', '无法获取列表'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="gateway">
      <strong>
        {g.enabled ? <ShieldCheck size={17} /> : <LockKeyhole size={17} />}
        {g.enabled
          ? t('Voice enabled', '语音已开启')
          : t('Voice locked', '语音已锁定')}
      </strong>
      <dl>
        {[
          [
            t('Worker secret', '服务端密钥'),
            g.secret
              ? t('Present · validity untested', '已配置 · 有效性待验证')
              : t('Missing', '缺失'),
          ],
          [
            t('Billing', '计费状态'),
            free
              ? t('Owner attestation only', '仅由所有者确认')
              : t('Unverified', '未确认'),
          ],
          [
            t('AI switch', 'AI 开关'),
            g.switchOn ? t('On', '开启') : t('Off', '关闭'),
          ],
          [t('Live target', '语音目标模型'), g.model || '—'],
          [t('Review target', '复盘目标模型'), g.textModel || '—'],
        ].map(([label, v]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <button disabled={busy || !g.secret || !free} onClick={check}>
        {busy ? '…' : t('Check model catalog', '检查模型目录')}
      </button>
      <p>
        {t(
          'Listing only. Billing and live access require separate checks.',
          '目录仅验证列举权限。计费和通话权限须独立核实。',
        )}
      </p>
      <h3>{t('Synthetic checks', '脱敏验收')}</h3>
      <p>
        {t(
          'Uses free quota. Fixed banking scenario only. No microphone, playback or personal records.',
          '占用免费额度。只使用固定的虚构银行场景，不启用麦克风，不播放音频，不读取个人档案。',
        )}
      </p>
      <div className="actions">
        <button disabled={busy || !g.enabled} onClick={() => run(true)}>
          {t('Test Live PCM', '测试实时语音返回')}
        </button>
        <button disabled={busy || !g.text} onClick={() => run(false)}>
          {t('Test assessment', '测试文本复盘')}
        </button>
      </div>
      <output aria-live="polite">{result}</output>
    </div>
  );
}
