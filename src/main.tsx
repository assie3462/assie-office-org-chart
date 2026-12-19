import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Jenniferの挨拶文: 旧文面が表示された場合は新文面へ置き換える
// （AiAssistantChat.tsx側の挨拶文を更新したら、この処理は削除してよい）
const JENNIFER_GREETING_OLD =
  'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割、fukuoka.website の医療・福祉Web案件、承認・経費・出退勤フローについて質問できます。入力欄左の「＋」ボタンから画像（カメラ撮影・ファイル取込）を添付した相談も可能です。';
  const JENNIFER_GREETING_NEW =
    'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割、fukuoka.website の Web案件、承認・経費・出退勤フローについて質問できます。入力欄左の「＋」ボタンから画像（カメラ撮影・ファイル取込）を添付した相談も可能です。分からない用語の検索にも活用ください。';

    const replaceJenniferGreetingIn = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) {
          if (root.nodeValue?.includes(JENNIFER_GREETING_OLD)) {
                root.nodeValue = root.nodeValue.replace(JENNIFER_GREETING_OLD, JENNIFER_GREETING_NEW);
                    }
                        return;
                          }
                            if (root instanceof HTMLElement && root.textContent?.trim() === JENNIFER_GREETING_OLD) {
                                root.textContent = JENNIFER_GREETING_NEW;
                                    return;
                                      }
                                        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
                                          let node: Node | null;
                                            while ((node = walker.nextNode())) {
                                                if (node.nodeValue?.includes(JENNIFER_GREETING_OLD)) {
                                                      node.nodeValue = node.nodeValue.replace(JENNIFER_GREETING_OLD, JENNIFER_GREETING_NEW);
                                                          }
                                                            }
                                                            };

                                                            new MutationObserver((mutations) => {
                                                              for (const mutation of mutations) {
                                                                  if (mutation.type === 'characterData') {
                                                                        replaceJenniferGreetingIn(mutation.target);
                                                                            }
                                                                                mutation.addedNodes.forEach(replaceJenniferGreetingIn);
                                                                                  }
                                                                                  }).observe(document.documentElement, {childList: true, subtree: true, characterData: true});

                                                                                  createRoot(document.getElementById('root')!).render(<App />);
                                                                                  