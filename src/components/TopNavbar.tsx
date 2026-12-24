/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { RegistrationApplication, ProcessStep, EnterpriseServiceType } from '../types';
import { 
  Building2, 
  Plus, 
  ChevronDown, 
  Check, 
  Trash2, 
  Sparkles, 
  FileCheck2,
  Clock,
  ShieldCheck,
  ArrowRight,
  X
} from 'lucide-react';

interface TopNavbarProps {
  currentStep?: ProcessStep;
  onSelectStep?: (step: ProcessStep) => void;
  unlockedSteps?: ProcessStep[];
  progressPct?: number;
  // Multi-service application props
  applications: RegistrationApplication[];
  currentAppId: string;
  onSwitchApplication: (id: string) => void;
  onAddNewApplication: (serviceType: EnterpriseServiceType) => void;
  onDiscardApplication: (id: string) => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  onSelectStep,
  applications,
  currentAppId,
  onSwitchApplication,
  onAddNewApplication,
  onDiscardApplication
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showNewTypeModal, setShowNewTypeModal] = useState(false);
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeApp = applications.find(a => a.id === currentAppId) || applications[0];
  const isActiveCustody = activeApp?.serviceType === 'custody';

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
        setConfirmDiscardId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const getStepBadge = (step: ProcessStep, isPaid: boolean, isCustody: boolean, isSigned?: boolean) => {
    if (isPaid) {
      if (isCustody && !isSigned) {
        return {
          text: '已支付 · 待签约',
          color: 'bg-blue-50 text-blue-700 border-blue-200'
        };
      }
      return {
        text: isCustody ? '已签约 · 托管中' : '已支付 · 办理中',
        color: 'bg-emerald-50 text-[#1D6C5E] border-emerald-200'
      };
    }
    switch (step) {
      case 'survey':
        return {
          text: isCustody ? '托管信息登记' : '意向调研中',
          color: 'bg-amber-50 text-amber-700 border-amber-200'
        };
      case 'proposal':
        return { text: '方案待确认', color: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'payment':
      case 'agreement':
        return {
          text: isCustody ? '待支付与签约' : '待支付',
          color: 'bg-rose-50 text-rose-700 border-rose-200'
        };
      case 'group':
        return { text: '服务群对接中', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
      case 'fill_details':
        return { text: '资料填报中', color: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'progress':
        return { text: '开办进度追踪', color: 'bg-teal-50 text-teal-700 border-teal-200' };
      default:
        return { text: '进行中', color: 'bg-slate-50 text-slate-700 border-slate-200' };
    }
  };

  const handleDiscardClick = (e: React.MouseEvent, appId: string) => {
    e.stopPropagation();
    if (confirmDiscardId === appId) {
      onDiscardApplication(appId);
      setConfirmDiscardId(null);
      setDropdownOpen(false);
    } else {
      setConfirmDiscardId(appId);
    }
  };

  const handleSelectNewType = (type: EnterpriseServiceType) => {
    setShowNewTypeModal(false);
    onAddNewApplication(type);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/70 transition-all">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
          
          {/* Left: Brand */}
          <div 
            onClick={() => onSelectStep && onSelectStep('survey')}
            className="flex items-center gap-2 cursor-pointer group shrink-0 select-none"
          >
            <div className="w-8 h-8 rounded-xl bg-[#E6F7F2] flex items-center justify-center text-[#2AA894]">
              <Sparkles className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-800 text-sm leading-tight whitespace-nowrap">
                  班步一企通
                </span>
                <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                  · {isActiveCustody ? '企业托管' : '新注册企业'}
                </span>
              </div>
              <div className="text-[10px] tracking-wide text-slate-400 font-medium whitespace-nowrap">
                企业设立与财税合规托管服务
              </div>
            </div>
          </div>

          {/* Right: Multi-service Application Switcher & Add Enterprise */}
          <div className="flex items-center gap-2" ref={dropdownRef}>
            {/* Service Switcher Dropdown */}
            <div className="relative">
              <button
                type="button"
                id="btn-switch-service-dropdown"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50/70 hover:bg-slate-100 text-slate-800 text-xs font-medium transition-all cursor-pointer shadow-2xs group"
                title="切换当前办理的企业服务"
              >
                {isActiveCustody ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#2AA894] shrink-0" />
                ) : (
                  <Building2 className="w-3.5 h-3.5 text-[#2AA894] shrink-0" />
                )}
                <div className="flex items-center gap-1.5 text-left max-w-[130px] sm:max-w-[210px]">
                  <span className="truncate font-semibold text-slate-800">
                    {activeApp ? activeApp.companyName : '当前企业服务'}
                  </span>
                  {applications.length > 1 && (
                    <span className="hidden sm:inline text-[11px] font-medium text-[#1D6C5E] shrink-0">
                      ({applications.length})
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180 text-slate-700' : ''}`} />
              </button>

              {/* Dropdown Panel */}
              {dropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200/90 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#2AA894]" />
                      <span className="text-xs font-bold text-slate-800">我的企业服务</span>
                      <span className="text-[11px] text-slate-400">· 共 {applications.length} 个</span>
                    </div>
                  </div>

                  {/* Applications list */}
                  <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
                    {applications.map((app) => {
                      const isCurrent = app.id === currentAppId;
                      const isPaid = app.order.status === 'paid';
                      const isCustody = app.serviceType === 'custody';
                      const badge = getStepBadge(app.currentStep, isPaid, isCustody, app.isAgreementSigned);
                      const canDiscard = !isPaid;

                      return (
                        <div
                          key={app.id}
                          onClick={() => {
                            onSwitchApplication(app.id);
                            setDropdownOpen(false);
                          }}
                          className={`p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5 ${
                            isCurrent
                              ? 'bg-[#F8FCFB] border-[#2AA894]/40 shadow-2xs'
                              : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className={`text-xs font-bold truncate ${isCurrent ? 'text-[#1D6C5E]' : 'text-slate-800'}`}>
                                  {app.companyName}
                                </span>
                                {isCurrent && (
                                  <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[10px] font-bold bg-[#2AA894] text-white shrink-0">
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    当前
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap tabular-nums">
                                <span className={isCustody ? 'text-[#1D6C5E] font-medium' : 'text-slate-500 font-medium'}>
                                  {isCustody ? '企业托管' : '新注册企业'}
                                </span>
                                <span>·</span>
                                <span>{app.plan.tierName.split('（')[0]}</span>
                                <span>·</span>
                                <span>¥{app.plan.finalPrice.toLocaleString()}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-medium whitespace-nowrap ${badge.color}`}>
                                {badge.text}
                              </span>
                            </div>
                          </div>

                          {/* Bottom bar of each item: creation date & discard option */}
                          <div className="flex items-center justify-between pt-1 border-t border-slate-100/80 text-[10px] text-slate-400">
                            <span className="flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3 text-slate-300" />
                              {app.createdAt}
                            </span>

                            <div className="flex items-center gap-2">
                              {canDiscard && (
                                <button
                                  type="button"
                                  onClick={(e) => handleDiscardClick(e, app.id)}
                                  className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
                                    confirmDiscardId === app.id
                                      ? 'bg-rose-500 text-white font-bold'
                                      : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                                  }`}
                                  title={confirmDiscardId === app.id ? '再次点击确认作废' : '未支付前可作废此服务'}
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>{confirmDiscardId === app.id ? '确定作废?' : '作废服务'}</span>
                                </button>
                              )}
                              {isPaid && (
                                <span className="text-emerald-700 flex items-center gap-0.5 font-medium">
                                  <FileCheck2 className="w-3 h-3" />
                                  已生效履约中
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                </div>
              )}
            </div>

            {/* Direct shortcut button: 新增企业 */}
            <button
              type="button"
              id="btn-add-enterprise-top"
              onClick={() => {
                setDropdownOpen(false);
                setShowNewTypeModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#2AA894]/40 bg-[#F2FBF8] hover:bg-[#E4F7F1] hover:border-[#2AA894] text-[#1D6C5E] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-2xs active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5] text-[#2AA894]" />
              <span>新增企业</span>
            </button>
          </div>

        </div>
      </header>

      {/* ==================== MODAL: SELECT NEW ENTERPRISE TYPE ==================== */}
      {showNewTypeModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowNewTypeModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full p-6 border border-slate-200/90 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 mb-5">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  选择新增企业服务类型
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  请根据企业当前是否已取得营业执照，选择对应的业务办理流程。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewTypeModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors cursor-pointer shrink-0"
                aria-label="关闭弹窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Option 1: 新注册企业 */}
              <button
                type="button"
                id="btn-choose-new-registration"
                onClick={() => handleSelectNewType('registration')}
                className="group text-left p-5 rounded-2xl border border-slate-200 hover:border-[#2AA894] bg-white hover:bg-[#F7FCFA] transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#1D6C5E] flex items-center justify-center mb-3.5 group-hover:bg-[#2AA894] group-hover:text-white transition-colors">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="text-xs text-slate-400 font-medium mb-1">
                    尚未设立 · 从零开办
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    新注册企业
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    适用于拟新设立公司，含需求评估、工商核名网申、营业执照及芯片五章领办，并可一站式搭配财税开户服务。
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#1D6C5E]">
                  <span>进入新企业设立</span>
                  <ArrowRight className="w-4 h-4 text-[#2AA894] group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>

              {/* Option 2: 企业托管 */}
              <button
                type="button"
                id="btn-choose-custody"
                onClick={() => handleSelectNewType('custody')}
                className="group text-left p-5 rounded-2xl border border-[#2AA894]/40 hover:border-[#2AA894] bg-[#F8FCFB] hover:bg-[#F0FAF7] transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#2AA894] text-white flex items-center justify-center mb-3.5 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="text-xs text-[#1D6C5E] font-medium mb-1">
                    已有营业执照 · 不含公司注册
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    企业托管
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    去除工商注册流程，直接确认委托方信息与企业现状，提供零申报与全年无忧托管套餐，并可协助开立银行/税务/社保公积金账户。
                  </p>
                </div>

                <div className="pt-3 border-t border-[#2AA894]/15 flex items-center justify-between text-xs font-semibold text-[#1D6C5E]">
                  <span>进入企业托管登记</span>
                  <ArrowRight className="w-4 h-4 text-[#2AA894] group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
