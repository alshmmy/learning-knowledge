import React, { useState } from 'react';
import { Download, FolderArchive, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isMobile,
    isWeChatOrQQ,
    isFileProtocol,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isFileProtocol) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          安装到桌面 / 离线用
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-blue-700" />
          <span className="hidden sm:inline">
            {isMobile ? '添加到手机桌面' : '离线包 / 安装到桌面'}
          </span>
          <span className="sm:hidden">离线安装</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="安装到桌面与离线包下载"
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  安装到桌面 &amp; 下载离线包
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  零配置即可像原生 App 打开，断网也能做 10,000 道内置题
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="关闭"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isWeChatOrQQ && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                <strong>提示：</strong>当前在微信 / QQ 内置窗口打开，请点击右上角{' '}
                <strong>···</strong> 选择「在默认浏览器打开（Safari / 华为浏览器）」，即可一键下载离线包或添加到桌面。
              </div>
            )}

            {isIOS ? (
              <ol className="text-xs text-slate-700 space-y-2 leading-relaxed list-decimal pl-4">
                <li>
                  确保使用苹果自带 <strong>Safari 浏览器</strong> 打开本页面。
                </li>
                <li className="flex items-center gap-1 flex-wrap">
                  点击底部工具栏 <strong>分享</strong> 图标（
                  <Share className="w-3.5 h-3.5 text-blue-700 inline" />
                  方框带向上箭头）。
                </li>
                <li>
                  向下滑动选择 <strong>“添加到主屏幕”</strong>，右上角点添加即可生成桌面 App 图标。
                </li>
              </ol>
            ) : isMobile ? (
              <ol className="text-xs text-slate-700 space-y-2 leading-relaxed list-decimal pl-4">
                <li>
                  使用 <strong>华为浏览器 / Edge / Chrome</strong> 打开本页面。
                </li>
                <li>
                  点击浏览器底部或右上角菜单（<strong>···</strong> 或 <strong>三条杠</strong>）。
                </li>
                <li>
                  选择 <strong>“添加到桌面 / 安装应用”</strong>，即可在无网络时照常打开。
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-700 space-y-2 leading-relaxed list-decimal pl-4">
                <li>
                  <strong>手机/电脑发给好友：</strong>直接下载下方 <code>.zip</code> 离线包或单文件 <code>.html</code>，解压后用浏览器打开即用。
                </li>
                <li>
                  <strong>浏览器直接安装：</strong>在 Chrome / Edge 地址栏右侧点击安装图标，或在手机 Safari / 华为浏览器添加到桌面。
                </li>
              </ol>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <a
                href="/download/k12-offline.zip"
                download="全科知识图谱-手机电脑离线包.zip"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors"
              >
                <FolderArchive className="w-3.5 h-3.5" />
                下载通用离线压缩包（.zip，约 700KB）
              </a>
              <a
                href="/download/k12-offline.html"
                download="全科知识图谱-点我直接打开.html"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                下载免解压单文件版（.html）
              </a>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-lg bg-blue-700 py-2.5 text-xs font-medium text-white hover:bg-blue-800 transition-colors"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
