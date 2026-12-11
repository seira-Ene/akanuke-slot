import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { InstallPlatform } from './domain/install';
import type { InstallState, Installer, PromptOutcome } from './install/installer';
import { InstallCenter } from './InstallCenter';

/** ブラウザの代わり：canPrompt なら prompt() で outcome を返し、追加したらボタンを消す */
function fakeInstaller(init: Partial<InstallState> & { platform?: InstallPlatform }, outcome: PromptOutcome = 'accepted') {
  let state: InstallState = { standalone: false, installed: false, canPrompt: false, platform: 'desktop', ...init };
  const listeners = new Set<() => void>();
  let prompted = 0;
  const installer: Installer = {
    state: () => state,
    prompt() {
      prompted++;
      if (!state.canPrompt) return Promise.resolve('unavailable');
      state = { ...state, canPrompt: false, installed: outcome === 'accepted' };
      for (const l of listeners) l();
      return Promise.resolve(outcome);
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  return {
    installer,
    get prompted() {
      return prompted;
    },
  };
}

const installButton = () => screen.queryByRole('button', { name: 'アプリとして保存（ホーム画面・デスクトップに追加）' });

describe('📲 アプリとして保存', () => {
  it('ブラウザの仕組みが使えれば、押すとすぐ「インストールしますか？」。追加したらボタンは消える', async () => {
    const user = userEvent.setup();
    const fake = fakeInstaller({ canPrompt: true, platform: 'android' });
    render(<InstallCenter installer={fake.installer} />);
    const button = installButton();
    if (!button) throw new Error('ボタンがない');
    await user.click(button);
    expect(fake.prompted).toBe(1);
    expect(installButton()).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('iPhone では「共有 → ホーム画面に追加」の手順を出す', async () => {
    const user = userEvent.setup();
    render(<InstallCenter installer={fakeInstaller({ platform: 'ios' }).installer} />);
    const button = installButton();
    if (!button) throw new Error('ボタンがない');
    await user.click(button);
    const dialog = screen.getByRole('dialog', { name: '📲 ホーム画面に追加する' });
    expect(dialog).toHaveTextContent('共有ボタン');
    expect(dialog).toHaveTextContent('「ホーム画面に追加」');
    await user.click(screen.getByRole('button', { name: 'わかった' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('PC で仕組みが使えないブラウザでは、デスクトップに追加する手順を出す', async () => {
    const user = userEvent.setup();
    render(<InstallCenter installer={fakeInstaller({ platform: 'desktop' }).installer} />);
    const button = installButton();
    if (!button) throw new Error('ボタンがない');
    await user.click(button);
    expect(screen.getByRole('dialog', { name: '📲 デスクトップに追加する' })).toHaveTextContent('インストール');
  });

  it('すでにアプリとして開いているときはボタンを出さない', () => {
    render(<InstallCenter installer={fakeInstaller({ standalone: true, canPrompt: true }).installer} />);
    expect(installButton()).not.toBeInTheDocument();
  });
});
