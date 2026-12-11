import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Art } from '../domain/art';
import { AwakeningIntro } from './AwakeningOverlay';
import { KakuhenOverlay } from './KakuhenOverlay';
import { MissionBanner } from './MissionBanner';
import { PremiumOverlay } from './PresentationOverlays';
import { TimeSlipOverlay } from './TimeSlipOverlay';

const noop = () => {};
const special: Art = { key: 'bust-6-special', url: '/art/bust-6-special.webp', emoji: '👩', alt: 'とっておきのわたし' };
const enter = { kind: 'enter', trigger: 'rainbow' } as const;

describe('演出のロゴ（あればロゴ、なければ今までの文字）', () => {
  it('確変突入：ロゴ「SUPER KAKUHEN 確変突入!!」と特別な絵。ロゴがなければ文字', () => {
    const { unmount } = render(
      <KakuhenOverlay event={enter} phase="result" onSkip={noop} logos={{ enter: '/art/logo-kakuhen.webp', continue: null }} art={special} />,
    );
    expect(screen.getByTestId('kakuhen-logo')).toHaveAttribute('src', '/art/logo-kakuhen.webp');
    expect(screen.getByTestId('art-image')).toHaveAttribute('data-art', 'bust-6-special');
    unmount();
    render(<KakuhenOverlay event={enter} phase="result" onSkip={noop} />);
    expect(screen.queryByTestId('kakuhen-logo')).not.toBeInTheDocument();
    expect(screen.getByTestId('kakuhen-overlay')).toHaveTextContent('🔥 確変突入!!');
  });

  it('確変の継続：「継続!!」が出たときだけロゴ（煽りの間は文字）', () => {
    const cont = { kind: 'continue', set: 2 } as const;
    const logos = { enter: null, continue: '/art/logo-continue.webp' };
    const { unmount } = render(<KakuhenOverlay event={cont} phase="tease" onSkip={noop} logos={logos} />);
    expect(screen.queryByTestId('kakuhen-logo')).not.toBeInTheDocument();
    expect(screen.getByTestId('kakuhen-overlay')).toHaveTextContent('継続抽選');
    unmount();
    render(<KakuhenOverlay event={cont} phase="result" onSkip={noop} logos={logos} />);
    expect(screen.getByTestId('kakuhen-logo')).toHaveAttribute('src', '/art/logo-continue.webp');
    expect(screen.getByTestId('kakuhen-overlay')).toHaveTextContent('2 セット目');
  });

  it('覚醒ゾーン：割れたあとのロゴ。AWAKENING ZONE の札は残す', () => {
    render(<AwakeningIntro phase="logo" onSkip={noop} logoUrl="/art/logo-awakening.webp" />);
    expect(screen.getByTestId('awakening-logo')).toHaveAttribute('src', '/art/logo-awakening.webp');
    expect(screen.getByTestId('awakening-intro')).toHaveTextContent('AWAKENING ZONE');
  });

  it('タイムスリップ：ロゴ「TIME SLIP!!」と戻る年齢（虹は MIRACLE）', () => {
    const { unmount } = render(<TimeSlipOverlay slip="gold" onSkip={noop} logoUrl="/art/logo-timeslip.webp" />);
    expect(screen.getByTestId('time-slip-logo')).toHaveAttribute('src', '/art/logo-timeslip.webp');
    expect(screen.getByTestId('time-slip')).toHaveTextContent('6年前の24歳へ!!');
    unmount();
    render(<TimeSlipOverlay slip="rainbow" onSkip={noop} logoUrl="/art/logo-timeslip.webp" />);
    expect(screen.getByTestId('time-slip')).toHaveTextContent('MIRACLE');
    expect(screen.getByTestId('time-slip')).toHaveTextContent('10年前の20歳へ!!');
  });

  it('特別ミッション達成：ロゴ「MISSION CLEAR!!」とごほうび。失敗にはロゴを出さない', () => {
    const { unmount } = render(<MissionBanner result="success" bonus={15} issued={null} onSkip={noop} logoUrl="/art/logo-mission.webp" />);
    expect(screen.getByTestId('mission-logo')).toHaveAttribute('src', '/art/logo-mission.webp');
    expect(screen.getByTestId('mission-banner')).toHaveTextContent('全ステータス +15');
    unmount();
    render(<MissionBanner result="failure" bonus={0} issued={null} onSkip={noop} logoUrl="/art/logo-mission.webp" />);
    expect(screen.queryByTestId('mission-logo')).not.toBeInTheDocument();
  });

  it('PREMIUM：特別な絵を添える（なければ絵なし）', () => {
    const { unmount } = render(<PremiumOverlay onSkip={noop} art={special} />);
    expect(screen.getByTestId('art-image')).toHaveAttribute('data-art', 'bust-6-special');
    unmount();
    render(<PremiumOverlay onSkip={noop} />);
    expect(screen.queryByTestId('art-image')).not.toBeInTheDocument();
  });
});
