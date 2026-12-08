import { catalogFromFiles, type ArtLibrary } from '../domain/art';

/**
 * src/assets/art/ に置かれた画像を、ビルドのときに見つけて URL にする（ない画像を取りにいく通信は起きない）。
 * URL を集めるだけなので、画像そのものは画面に出したときに読み込む（遊んでいるヒロインの絵だけ）。
 * フォルダの形・ファイル名・大きさの決まりは src/assets/art/README.md。
 */
const files = import.meta.glob<string>(['../assets/art/**/*', '!../assets/art/**/*.md'], {
  eager: true,
  query: '?url',
  import: 'default',
});

const found = catalogFromFiles(files);

/** 置かれている画像（ヒロインごとの絵とロゴ） */
export const artLibrary: ArtLibrary = found.library;

/** 決まりにない名前のファイル（つづりの間違いなど。テストで空であることを確かめる） */
export const unknownArtFiles: readonly string[] = found.unknown;
