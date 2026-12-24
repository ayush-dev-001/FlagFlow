import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { API_URL } from './api/client';
import { useFlags, useFlag } from './api/queries';
import { useAuth } from './auth/AuthProvider';
import { CreateFlagDialog } from './flags/CreateFlagDialog';
import { PageHeader } from './shell/PageHeader';
import { CopyButton, ErrorState, LoadingRows } from './ui/kit';
import { Button } from './ui/primitives';
import { examples } from './examples';

const link = 'text-white underline decoration-white/40 underline-offset-4 hover:decoration-white';
const base = new URL(API_URL.replace(/\/api\/?$/, '') + '/', window.location.origin).href.replace(/\/$/, '');
function Step({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return (
    <section className="flex gap-3 border-t border-line py-7 sm:gap-6">
      <span className="mt-1 font-mono text-sm text-subtle">{number}</span>
      <div className="min-w-0 flex-1 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-white">{title}</h2>
        {children}
      </div>
    </section>
  );
}
function Code({ title, value }: { title: string; value: string }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
        <span className="font-mono text-xs">{title}</span>
        <CopyButton value={value} />
      </div>
      <pre tabIndex={0} className="overflow-auto p-4 text-[13px] leading-6 text-white">
        <code>{value}</code>
      </pre>
    </div>
  );
}

function Guide({ id }: { id: string }) {
  const flag = useFlag(id, 5000);
  const [language, setLanguage] = useState<keyof ReturnType<typeof examples>>('cURL');
  const f = flag.data;
  if (flag.isError) return <ErrorState error={flag.error} onRetry={() => void flag.refetch()} />;
  if (!f) return <LoadingRows label="Loading integration" />;
  const snippets = examples(f.key);
  const sample = snippets[language];
  const expected = f.enabled && (f.targetAll || f.targets.includes('U001'));
  return (
    <>
      <Step number="03" title="Check the flag from your backend">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Backend language">
          {Object.keys(snippets).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={language === name}
              className="rounded-control border border-line px-3 py-2 text-sm hover:bg-hover aria-pressed:bg-white aria-pressed:text-ink"
              onClick={() => setLanguage(name as keyof typeof snippets)}
            >
              {name}
            </button>
          ))}
        </div>
        <p>{sample.help}</p>
        <Code title={language} value={sample.code} />
        <p>
          For <code>U001</code>, the current rules return{' '}
          <strong className="text-white">{String(expected)}</strong>. A successful response with{' '}
          <code>false</code> means the feature stays off for this user.
        </p>
      </Step>
      <Step number="04" title="Verify the request">
        <div role="status" className="rounded-card border border-line bg-surface p-5">
          <p className={f.lastEvaluatedAt ? 'font-medium text-lime' : 'font-medium text-white'}>
            {f.lastEvaluatedAt ? 'Evaluation received' : 'Waiting for the first evaluation'}
          </p>
          {f.lastEvaluatedAt && <p>Last recorded {new Date(f.lastEvaluatedAt).toLocaleString()}</p>}
          <p className="mt-2 text-sm">
            This reflects requests for this flag across your organization, including bulk evaluations. We
            check every 5 seconds. Repeat requests may take a minute to register.
          </p>
        </div>
        <p>
          Replace U001 with the signed-in user’s ID from your backend. Use the result to choose between the
          new and existing feature. On timeout or error, log the failure without credentials and keep the
          existing behavior.
        </p>
        {language === 'Node.js' && (
          <Code
            title="Inside your server request handler"
            value={`// Use the helper above in place of the test call.
let enabled = false;
try {
  enabled = await isEnabled(String(user.id));
} catch {
  console.warn('FlagFlow unavailable, using existing feature');
}
return enabled ? renderNewFeature() : renderExistingFeature();`}
          />
        )}
        <p>
          <Link className={link} to={'/flags/' + id}>
            Open flag settings
          </Link>{' '}
          to review the audience. On a test flag, list only U001, enable it and run the example again. Check
          that U001 gets true and U002 gets false.
        </p>
      </Step>
    </>
  );
}

export function IntegrationsPage() {
  const { user } = useAuth();
  const flags = useFlags('');
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const id = params.get('flag') || flags.data?.[0]?.id;
  const select = (flag: string) => setParams({ flag }, { replace: true });
  return (
    <div className="mx-auto max-w-3xl text-[15px] leading-relaxed text-muted">
      <PageHeader
        title="Connect your app"
        description="Check a feature flag from your server, then change who gets the feature without another deploy."
        actions={
          <a className={link} href={API_URL + '/docs'} target="_blank" rel="noreferrer">
            API reference ↗
          </a>
        }
      />
      <Step number="01" title="Configure your server">
        <p>
          Set these environment variables in your backend. Replace the placeholder with the key you saved. For
          local Bash tests, prefix each line with <code>export</code>. Restart running services after changes.
        </p>
        <Code
          title="Server environment"
          value={'FLAGFLOW_URL=' + base + '\nFLAGFLOW_API_KEY=replace_with_your_key'}
        />
        <p>
          Keep the key out of browser code, mobile apps and Git. Use a secret manager in production.{' '}
          {user?.role === 'ADMIN' ? (
            <Link to="/settings" className={link}>
              Manage API keys
            </Link>
          ) : (
            'Ask an organization admin to configure the key.'
          )}
        </p>
      </Step>
      <Step number="02" title="Choose a feature flag">
        <p>
          Try a new flag called <code>new_checkout</code> with <strong>Listed users</strong> and the test ID{' '}
          <code>U001</code>. New flags start off.
        </p>
        {flags.isError ? (
          <ErrorState error={flags.error} onRetry={() => void flags.refetch()} />
        ) : !flags.data ? (
          <LoadingRows label="Loading flags" />
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {flags.data.length > 0 && (
              <select
                aria-label="Feature flag"
                className="min-w-0 max-w-full flex-1 rounded-control border border-line bg-surface p-3 font-mono text-white"
                value={id}
                onChange={(e) => select(e.target.value)}
              >
                {!flags.data.some((f) => f.id === id) && <option value={id}>Selected flag</option>}
                {flags.data.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.key}
                  </option>
                ))}
              </select>
            )}
            <Button variant={flags.data.length ? 'secondary' : 'primary'} onClick={() => setCreating(true)}>
              Create flag
            </Button>
          </div>
        )}
        <CreateFlagDialog open={creating} onClose={() => setCreating(false)} onCreated={select} />
      </Step>
      {id ? (
        <Guide id={id} />
      ) : (
        <p className="mb-6">
          Once you create a flag, your code examples and verification status will appear here.
        </p>
      )}
      <details className="border-t border-line py-5">
        <summary className="cursor-pointer font-medium text-white">Troubleshooting and live updates</summary>
        <div className="mt-4 space-y-3">
          <p>400 — Check the user ID. Use 1–128 letters, digits or _ . : @ - characters.</p>
          <p>
            401 — Check the x-api-key header and replace revoked keys. If a flag always returns false, check
            the key belongs to the right organization, the flag exists and the user is targeted.
          </p>
          <p>
            429 — Back off and retry later. For several flags use GET /v1/flags/evaluate?userId=U001 once per
            request.
          </p>
          <p>
            REST checks pick up changes on the next request. For live changes, load GET /v1/snapshot on your
            server and subscribe to GET /v1/stream with the same header. Refresh the snapshot on reconnect or
            a version gap. Keep targeting lists private and send only evaluated values to your frontend.
          </p>
        </div>
      </details>
      <Link to="/flags" className={link}>
        Back to flags
      </Link>
    </div>
  );
}
