/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { RegistrationPlan, PaymentOrder, EnterpriseServiceType, CustodyInfoData } from '../types';
import { 
  FileText, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  CreditCard, 
  QrCode, 
  Download, 
  Printer, 
  ArrowRight, 
  ArrowLeft, 
  Building2, 
  Award, 
  Check, 
  Receipt,
  ExternalLink,
  MessageSquare,
  Clock,
  HelpCircle,
  X,
  AlertCircle,
  Sparkles,
  ChevronRight,
  FileEdit,
  Trash2,
  Info,
  Copy,
  Landmark,
  PenTool
} from 'lucide-react';

interface AgreementAndPaymentStepProps {
  serviceType?: EnterpriseServiceType;
  custodyInfo?: CustodyInfoData;
  plan: RegistrationPlan;
  order: PaymentOrder;
  isDetailsSubmitted?: boolean;
  isAgreementSigned?: boolean;
  agreementSignedAt?: string;
  onSignAgreement?: () => void;
  onUpdateOrder?: (order: PaymentOrder | ((prev: PaymentOrder) => PaymentOrder)) => void;
  onPaymentSuccess?: () => void;
  onPaid?: (orderData: Partial<PaymentOrder>) => void;
  onBack: () => void;
  onProceedToFillDetails?: () => void;
  onEditCustodyInfo?: () => void;
  onDiscardCurrentService?: () => void;
}

export const AgreementAndPaymentStep: React.FC<AgreementAndPaymentStepProps> = ({
  serviceType = 'registration',
  custodyInfo,
  plan,
  order,
  isDetailsSubmitted,
  isAgreementSigned = false,
  agreementSignedAt,
  onSignAgreement,
  onUpdateOrder,
  onPaymentSuccess,
  onPaid,
  onBack,
  onProceedToFillDetails,
  onEditCustodyInfo,
  onDiscardCurrentService
}) => {
  const isCustody = serviceType === 'custody';
  const isZeroCustody = plan?.selectedTier === 'custody_zero';
  const isPaid = order?.status === 'paid';
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Check persisted submission status
  const [localSubmitted] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('banbu-registration-20260913-v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.status === 'submitted';
      }
    } catch (e) {}
    return false;
  });

  const effectiveSubmitted = Boolean(isDetailsSubmitted || localSubmitted);

  const formatMoney = (val?: number | null) => {
    if (val === undefined || val === null || isNaN(val)) return '0';
    return val.toLocaleString();
  };

  const finalPrice = plan?.finalPrice ?? order?.amount ?? 2280;
  const totalOriginal = plan?.totalOriginal ?? 8180;
  const totalDiscount = plan?.totalDiscount ?? (totalOriginal - finalPrice);
  const items = plan?.items || [];

  // Agreement confirmation state
  const [hasAgreed, setHasAgreed] = useState(true);
  const [showAgreementModal, setShowAgreementModal] = useState(false);
  const [showServiceContentModal, setShowServiceContentModal] = useState(false);
  const [showWecomModal, setShowWecomModal] = useState(false);

  // Payment method
  const [payMethod, setPayMethod] = useState<'wechat' | 'alipay'>(
    order.paymentMethod === 'alipay' ? 'alipay' : 'wechat'
  );

  // Cashier modal (直接支付 - 注册流程使用)
  const [showPayModal, setShowPayModal] = useState(false);
  const [isProcessingPay, setIsProcessingPay] = useState(false);

  // Custody inline payment & signing states
  const [custodyPayTab, setCustodyPayTab] = useState<'scan' | 'bank'>(
    order.paymentMethod === 'bank' ? 'bank' : 'scan'
  );
  const [custodyScanChannel, setCustodyScanChannel] = useState<'wechat' | 'alipay'>(
    order.paymentMethod === 'alipay' ? 'alipay' : 'wechat'
  );
  const [isProcessingCustodyPay, setIsProcessingCustodyPay] = useState(false);
  const [showCustodyPayModal, setShowCustodyPayModal] = useState(false);
  const [signConfirmChecked, setSignConfirmChecked] = useState(true);

  const openCustodyPayModal = (tab: 'scan' | 'bank') => {
    setCustodyPayTab(tab);
    setShowCustodyPayModal(true);
  };

  // Bank transfer account details for custody
  const BANK_RECEIVER = {
    accountName: '班步企业管理服务有限公司',
    accountNo: '7559 6281 4310 908',
    bankName: '招商银行股份有限公司深圳高新园支行',
    bankCode: '308584001053'
  };
  const transferRemark = `${custodyInfo?.companyName?.trim() || '委托企业全称'} ${order.orderNo}`;

  // Toast message
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleCopyText = (text: string, successMsg: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => showToast(successMsg)
      );
    } else {
      showToast(successMsg);
    }
  };

  // Triggered when user clicks "立即支付" - 只进行支付 (注册流程)
  const handleStartPayment = () => {
    if (!hasAgreed) {
      showToast(isCustody ? '请先勾选同意《企业服务委托协议》' : '请先勾选同意《委托代理服务协议》');
      return;
    }
    setShowPayModal(true);
  };

  // Confirm payment in Cashier modal (注册流程)
  const handleCompletePayment = () => {
    setIsProcessingPay(true);
    setTimeout(() => {
      setIsProcessingPay(false);
      setShowPayModal(false);

      const now = new Date().toLocaleString('zh-CN', { hour12: false });
      const updatedOrder: PaymentOrder = {
        ...order,
        status: 'paid',
        paidAt: now,
        paymentMethod: payMethod,
        amount: plan.finalPrice
      };

      if (onUpdateOrder) {
        onUpdateOrder(updatedOrder);
      }
      if (onPaymentSuccess) {
        onPaymentSuccess();
      }
      if (onPaid) {
        onPaid(updatedOrder);
      }

      showToast('支付成功！委托代办已生效，已生成专属服务清单与企微顾问');
    }, 900);
  };

  // Confirm custody payment (扫码支付 / 银行对公转账)
  const handleCustodyCompletePayment = (method: 'wechat' | 'alipay' | 'bank') => {
    setIsProcessingCustodyPay(true);
    setTimeout(() => {
      setIsProcessingCustodyPay(false);
      setShowCustodyPayModal(false);

      const now = new Date().toLocaleString('zh-CN', { hour12: false });
      const updatedOrder: PaymentOrder = {
        ...order,
        status: 'paid',
        paidAt: now,
        paymentMethod: method,
        amount: plan.finalPrice
      };

      if (onUpdateOrder) {
        onUpdateOrder(updatedOrder);
      }
      if (onPaymentSuccess) {
        onPaymentSuccess();
      }
      if (onPaid) {
        onPaid(updatedOrder);
      }

      showToast(
        method === 'bank'
          ? '已登记银行对公转账信息，请继续完成下方《企业服务委托单》签署'
          : '扫码支付成功！可开具企业发票用于公司报销，请继续签署服务协议'
      );
    }, 650);
  };

  const custodyPayMethodLabel =
    order?.paymentMethod === 'bank'
      ? '银行对公转账'
      : order?.paymentMethod === 'alipay'
      ? '支付宝扫码'
      : '微信扫码';

  // Checklist items for enterprise custody: 1. 支付 -> 2. 签署服务协议 -> 3. 官方渠道核验企业资质与托管建档 -> 4~7 后续承接
  const custodyChecklistItems: Array<{
    stepKey?: 'custody_pay' | 'custody_sign' | 'custody_verify';
    title: string;
    desc: string;
    status: string;
    statusLabel: string;
    dept: string;
    time: string;
    isPrereq: boolean;
  }> = [
    {
      stepKey: 'custody_pay',
      title: `支付企业托管服务费用（¥${formatMoney(finalPrice)}）`,
      desc: isPaid
        ? order.paymentMethod === 'bank'
          ? `已选择银行对公转账并提交核账（备注：${transferRemark}），财务确认到账后自动同步付款回执至联系邮箱。`
          : `已完成${custodyPayMethodLabel}支付（实付 ¥${formatMoney(order?.amount ?? finalPrice)}），支持开具企业抬头增值税发票及付款凭证用于公司报销。`
        : '支持微信/支付宝扫码支付（个人垫付后可凭发票向公司报销）或银行对公转账，请任选一种方式完成付款。',
      status: isPaid ? 'completed' : 'in_progress',
      statusLabel: isPaid
        ? order.paymentMethod === 'bank'
          ? '已转账 · 财务核账中'
          : '已完成支付'
        : '进行中 · 待支付',
      dept: isPaid
        ? order.paymentMethod === 'bank'
          ? '银行对公转账'
          : `${custodyPayMethodLabel} · 支持公司报销`
        : '扫码支付 / 银行对公转账',
      time: isPaid ? order.paidAt || '已完成' : '请先选择支付方式',
      isPrereq: !isPaid
    },
    {
      stepKey: 'custody_sign',
      title: '签署《企业服务委托单》服务协议',
      desc: isAgreementSigned
        ? `已完成《企业服务委托单》电子签署，明确委托方信息、服务范围、资料授权及企业现状确认，具有同等法律效力。`
        : '确认《企业服务委托单》中的委托方信息、托管服务内容、标准价格、企业现状及双方责任条款并完成在线签署。',
      status: isAgreementSigned ? 'completed' : isPaid ? 'in_progress' : 'waiting',
      statusLabel: isAgreementSigned
        ? '已签署生效'
        : isPaid
        ? '进行中 · 待签署'
        : '待支付后签署',
      dept: '电子委托协议',
      time: isAgreementSigned ? agreementSignedAt || '已签署' : isPaid ? '预计 1 分钟' : '支付后签署',
      isPrereq: isPaid && !isAgreementSigned
    },
    {
      stepKey: 'custody_verify',
      title: '官方渠道核验企业资质与托管建档',
      desc:
        isPaid && isAgreementSigned
          ? `专属会计师正在通过官方渠道核验【${custodyInfo?.companyName || '委托企业'}】营业执照信息、注册地址及法定代表人信息，核验完成后立即建立标准托管档案（无需重复填报设立资料）。`
          : `【前置条件：完成支付与服务协议签署后启动】由专属会计师通过官方渠道核验【${custodyInfo?.companyName || '委托企业'}】营业执照、注册地址及法定代表人信息并建立标准托管档案。`,
      status: isPaid && isAgreementSigned ? 'in_progress' : 'waiting',
      statusLabel: isPaid && isAgreementSigned ? '进行中 · 官方核验建档' : '支付并签约后启动',
      dept: '专属财税团队',
      time: isPaid && isAgreementSigned ? '预计 2 小时内完成' : '签约后 2 小时内',
      isPrereq: isPaid && isAgreementSigned
    },
    {
      title: '银行基本户开户状态确认与协助',
      desc:
        custodyInfo?.bankAccountStatus === '已完成'
          ? '委托方确认银行基本户已开立，后续由会计师直接对接对公账户回单与银企对账。'
          : custodyInfo?.bankAccountStatus === '未完成，需协助办理'
          ? '委托方确认需协助办理，专属顾问将对接合作商业银行绿色通道预约开立基本户。'
          : '委托方确认自行办理基本户开户，开立完成后将基本户信息表同步给专属会计师即可。',
      status: custodyInfo?.bankAccountStatus === '已完成' ? 'completed' : 'waiting',
      statusLabel:
        custodyInfo?.bankAccountStatus === '已完成'
          ? '已完成 · 无需协助'
          : custodyInfo?.bankAccountStatus === '未完成，需协助办理'
          ? '待协助办理'
          : '自行办理中',
      dept: '合作商业银行 / 客户对接',
      time: custodyInfo?.bankAccountStatus === '已完成' ? '已就绪' : '核验后次日对接',
      isPrereq: false
    },
    {
      title: `电子税务局报道与税种核定（税务类型：${custodyInfo?.taxpayerType || '待核定'}）`,
      desc:
        custodyInfo?.taxRegistrationStatus === '已完成'
          ? '委托方确认已完成税务报道，专属会计师将协助完成电子税务局办税员实名授权绑定并复核核定税种。'
          : custodyInfo?.taxRegistrationStatus === '未完成，需协助办理'
          ? '委托方确认需协助办理税务报道，专员将协同完成新电局实名登记、税种核定及数电发票额度确认。'
          : '委托方确认自行办理税务报道，完成后联系会计师绑定办税权限即可开展申报。',
      status: custodyInfo?.taxRegistrationStatus === '已完成' ? 'completed' : 'waiting',
      statusLabel:
        custodyInfo?.taxRegistrationStatus === '已完成'
          ? '已完成 · 待绑定办税员'
          : custodyInfo?.taxRegistrationStatus === '未完成，需协助办理'
          ? '待协助办理'
          : '自行办理中',
      dept: '国家税务总局电子税局',
      time: custodyInfo?.taxRegistrationStatus === '已完成' ? '已就绪' : '预计 1 工作日内',
      isPrereq: false
    },
    {
      title: '社保与住房公积金单位开户状态确认',
      desc: `社保单位开户：${custodyInfo?.socialSecurityStatus || '待确认'}；公积金单位开户：${custodyInfo?.housingFundStatus || '待确认'}。对标记需协助的项目由专员协助开立单位独立专户。`,
      status:
        (custodyInfo?.socialSecurityStatus === '已完成' || custodyInfo?.socialSecurityStatus === '暂不需要') &&
        (custodyInfo?.housingFundStatus === '已完成' || custodyInfo?.housingFundStatus === '暂不需要')
          ? 'completed'
          : 'waiting',
      statusLabel:
        custodyInfo?.socialSecurityStatus === '未完成，需协助办理' || custodyInfo?.housingFundStatus === '未完成，需协助办理'
          ? '待协助开户'
          : (custodyInfo?.socialSecurityStatus === '已完成' || custodyInfo?.socialSecurityStatus === '暂不需要') &&
            (custodyInfo?.housingFundStatus === '已完成' || custodyInfo?.housingFundStatus === '暂不需要')
          ? '已确认 · 无需开户'
          : '自行办理中',
      dept: '人社局 / 公积金中心',
      time: '按需办理',
      isPrereq: false
    },
    {
      title: isZeroCustody ? '全年零申报托管与回执邮箱推送' : '初始建账 / 账务交接与全年记账报税托管',
      desc: isZeroCustody
        ? `按月/季代办增值税、附加税、企业所得税及个税零申报，含年度汇算清缴与工商年报指导；每期官方申报回执自动发送至 ${custodyInfo?.contactEmail || '预留联系邮箱'}。`
        : `持证会计师完成初始建账或老账交接，按月凭证装订、全税种申报及年度汇算清缴与年报公示；月度财务报表与申报回执自动发送至 ${custodyInfo?.contactEmail || '预留联系邮箱'}。`,
      status: 'planned',
      statusLabel: '全年 12 个月托管',
      dept: '专属财税团队',
      time: '按月/季交付',
      isPrereq: false
    }
  ];

  const registrationChecklistItems = [
    {
      title: '企业注册申报资料在线填报与合规初审',
      desc: effectiveSubmitted
        ? '已成功提交企业名称排查、股东股权架构、主要管理人员实名信息及经营场所证明。专属顾问正在进行合规初核，预计 2 小时内完成并对接网申审批系统。'
        : '在线登记企业备选字号、股东股权架构、主要人员实名信息及经营场所证明。专属顾问在您提交后 2 小时内完成合规审核并推进后续各项审批。',
      status: effectiveSubmitted ? 'completed' : 'in_progress',
      statusLabel: effectiveSubmitted ? '已完成填报 · 专员初审中' : '进行中 · 待填报',
      dept: effectiveSubmitted ? '已提交 · 企服专员初核中' : '独立专项填报模块 / 经办人在线录入',
      time: effectiveSubmitted ? '已提交（正在初核）' : '核心前置任务（约 10~15 分钟）',
      isPrereq: !effectiveSubmitted
    },
    {
      title: '市场监督管理局行政审批送审与执照领办',
      desc: effectiveSubmitted
        ? '【当前阶段】专人对接属地市监行政审批网申系统编制申报底稿，协同全体股东完成实名认证电子签名后，领办纸质营业执照正副本原件。'
        : '【前置条件：资料审核通过后启动】专人对接属地市监行政审批网申系统编制申报底稿，协同全体股东完成实名认证电子签名后，领办纸质营业执照正副本原件。',
      status: effectiveSubmitted ? 'in_progress' : 'waiting',
      statusLabel: effectiveSubmitted ? '进行中 · 底稿编制与政务网申' : '待资料审核后启动',
      dept: '市场监督管理局',
      time: effectiveSubmitted ? '预计 1~2 工作日办结' : '资料审核通过后 1~2 工作日',
      isPrereq: effectiveSubmitted
    },
    {
      title: '公安特行备案防伪芯片印章刻制（全套5枚）',
      desc: '【前置条件：执照下发后启动】公章、财务章、发票章、合同章、法人私章，公安特行刻印点内嵌芯片防伪备案。',
      status: 'pending',
      statusLabel: '执照核发后启动',
      dept: '公安局特行备案点',
      time: '执照下发后 4 小时'
    },
    {
      title: '合作商业银行对公账户绿色通道开户预约',
      desc: '【前置条件：证照齐全后启动】招商银行/工商银行/平安银行专属客户经理绿色通道对接，专人协同网点开户。',
      status: 'waiting',
      statusLabel: '证照齐全后启动',
      dept: '合作商业银行',
      time: '证照齐全后次日'
    },
    {
      title: '国家电子税务局企业税种核定与登记',
      desc: '【前置条件：开户完成后启动】办理电子税务局实名登记、税种核定、发票票种及数电发票额度申领。',
      status: 'pending',
      statusLabel: '开户完成后启动',
      dept: '国家税务总局电子税局',
      time: '开户完成后 1 工作日'
    },
    {
      title: '专属财税专员建账与全年记账报税托管',
      desc: '【常态化托管服务】持证资深会计师建立标准财务账套，按期纳税申报及汇算清缴。',
      status: 'planned',
      statusLabel: '按期交付',
      dept: '专属财税团队',
      time: '全年 12 个月托管'
    },
    {
      title: '单位独立社保与住房公积金开户及托管',
      desc: '【按需申报】开立单位专属五险一金账户，按月协助员工增减员申报与基数核算。',
      status: 'planned',
      statusLabel: '按需申报',
      dept: '人社局 / 公积金中心',
      time: '按月度办理'
    }
  ];

  const checklistItems = isCustody ? custodyChecklistItems : registrationChecklistItems;

  return (
    <div className="pb-32">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#0F172A] text-white text-xs font-semibold px-5 py-2.5 rounded-full shadow-xl flex items-center gap-2 animate-in fade-in zoom-in-95 duration-200">
          <CheckCircle2 className="w-4 h-4 text-[#36B39E]" />
          <span>{toast}</span>
        </div>
      )}

      <div className="relative overflow-hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 pb-4 relative z-10">

          {/* ========================================================= */}
          {/* ==================== STATE 1: UNPAID (Registration only) = */}
          {/* ========================================================= */}
          {!isPaid && !isCustody ? (
            <div>
              {/* Top Step Heading - states current step clearly */}
              <section className="mb-6">
                <div className="text-xs font-medium text-[#1D6C5E] mb-2 select-none">
                  {isCustody ? '企业托管 · 第 3 步 / 共 3 步' : '第 3 步 · 协议确认与支付'}
                </div>

                <h1 className="text-xl sm:text-2xl font-bold tracking-tight mb-1.5">
                  <span className="text-[#2AA894]">第 3 步：</span>
                  <span className="text-[#1D6C5E]">
                    {isCustody ? '确认企业托管协议并完成支付' : '确认委托协议并完成支付'}
                  </span>
                </h1>

                <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
                  {isCustody
                    ? '请核对委托方信息、托管服务方案与费用明细，确认协议并在线支付后即刻启动企业托管承接。'
                    : '请核对您的企业设立委托方案与费用明细，完成短信实名验证并在线支付，即可启动代办流程。'}
                </p>
              </section>

              {/* Custody Client Summary Strip before order table */}
              {isCustody && custodyInfo && (
                <div className="rounded-2xl p-4 sm:p-5 mb-5 border border-slate-200/80 bg-white">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#2AA894]" />
                      <span>委托方签约信息核对</span>
                    </span>
                    {onEditCustodyInfo && (
                      <button
                        type="button"
                        onClick={onEditCustodyInfo}
                        className="text-xs text-[#1D6C5E] hover:underline font-medium cursor-pointer"
                      >
                        修改信息
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                    <div className="sm:col-span-2 flex items-start gap-2">
                      <span className="text-slate-400 w-28 shrink-0">委托方（企业名称）</span>
                      <span className="font-semibold text-slate-800">{custodyInfo.companyName}（盖章）</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 w-28 shrink-0">联系人 / 电话</span>
                      <span className="font-medium text-slate-800 tabular-nums">
                        {custodyInfo.contactName} · {custodyInfo.contactPhone}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 w-28 shrink-0">接收报表/回执邮箱</span>
                      <span className="font-medium text-slate-800 break-all">{custodyInfo.contactEmail}</span>
                    </div>
                    <div className="sm:col-span-2 flex items-start gap-2">
                      <span className="text-slate-400 w-28 shrink-0">联系地址</span>
                      <span className="font-medium text-slate-800">{custodyInfo.contactAddress}</span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#2AA894] shrink-0" />
                    <span>备注：营业执照信息、注册地址、法定代表人信息等，以官方渠道核验结果为准。</span>
                  </div>
                </div>
              )}

              {/* Section 1: Order Summary & Itemized Table */}
              <div className="rounded-2xl p-5 sm:p-6 mb-5 border border-slate-200/80 bg-white">
                <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#E6F7F2] flex items-center justify-center text-[#36B39E]">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-800">
                        {isCustody ? '企业托管方案与费用明细' : '委托代办方案与费用明细'}
                      </h2>
                      <span className="text-[11px] text-slate-400 tabular-nums">订单号：{order.orderNo}</span>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#2AA894] bg-[#E6F7F2] px-2.5 py-0.5 rounded-full">
                    {plan.tierName || (plan.selectedTier === 'standard' ? '企业注册服务' : plan.selectedTier === 'bundle_general' ? '全年无忧服务（一般纳税人）' : '全年无忧服务（小规模）')}
                  </span>
                </div>

                {/* Items Table */}
                <div className="border border-slate-200/80 rounded-xl overflow-hidden mb-4">
                  <div className="bg-slate-50/80 px-3.5 py-2 grid grid-cols-12 text-xs font-medium text-slate-500 border-b border-slate-200/80">
                    <span className="col-span-6">服务项目及交付标准</span>
                    <span className="col-span-2 text-right">参考原价</span>
                    <span className="col-span-2 text-right">优惠免收</span>
                    <span className="col-span-2 text-right">结算金额</span>
                  </div>

                  <div className="divide-y divide-slate-100 text-xs text-slate-700">
                    {items.map((item, idx) => {
                      const orig = item?.originalPrice ?? item?.price ?? 0;
                      const current = item?.price ?? 0;
                      const waived = Math.max(0, orig - current);
                      const isFreeItem = item?.isFree || item?.isGift || current === 0;

                      return (
                        <div key={item.id || idx} className="px-3.5 py-2.5 grid grid-cols-12 items-center hover:bg-slate-50/50 transition-colors">
                          <div className="col-span-6 pr-2">
                            <div className="font-medium text-slate-800 flex items-center gap-1.5 flex-wrap">
                              <span>{item.name}</span>
                              {isFreeItem && (
                                <span className="text-[10px] text-[#2AA894] bg-[#E6F7F2] px-1.5 py-0.2 rounded border border-[#36B39E]/30">
                                  免除
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400 block mt-0.5 truncate">{item.desc}</span>
                          </div>
                          <div className="col-span-2 text-right text-slate-400 line-through">
                            ¥{formatMoney(orig)}
                          </div>
                          <div className="col-span-2 text-right text-[#2AA894] font-medium">
                            {waived > 0 ? `-¥${formatMoney(waived)}` : '—'}
                          </div>
                          <div className="col-span-2 text-right font-medium text-slate-800">
                            {isFreeItem ? (
                              <span className="text-[#2AA894] font-medium text-xs">免除</span>
                            ) : (
                              <span>¥{formatMoney(current)}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Calculation Bar */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>服务原价合计：</span>
                    <span className="line-through">¥{formatMoney(totalOriginal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#2AA894] font-medium">
                    <span>免收规费及套餐优惠：</span>
                    <span>-¥{formatMoney(totalDiscount)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between font-bold text-slate-800">
                    <span>最终应付金额：</span>
                    <span className="text-xl font-black text-[#36B39E]">¥{formatMoney(finalPrice)}</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Minimal Service Agreement Confirmation */}
              <div className="rounded-xl p-3.5 sm:p-4 mb-5 border border-slate-200/80 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs text-slate-700 select-none">
                  <input
                    type="checkbox"
                    id="checkbox-agreement"
                    checked={hasAgreed}
                    onChange={(e) => setHasAgreed(e.target.checked)}
                    className="w-4 h-4 text-[#36B39E] border-slate-300 rounded focus:ring-[#36B39E] cursor-pointer shrink-0"
                  />
                  <label htmlFor="checkbox-agreement" className="cursor-pointer">
                    <span>我已阅读并同意</span>
                    <button
                      type="button"
                      onClick={() => setShowAgreementModal(true)}
                      className="text-[#36B39E] font-medium underline hover:text-[#2AA894] mx-1 cursor-pointer inline-flex items-center gap-0.5"
                    >
                      <span>{isCustody ? '《企业服务委托协议（企业服务委托单）》' : '《委托代理服务协议》'}</span>
                      <ExternalLink className="w-3 h-3 inline" />
                    </button>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAgreementModal(true)}
                  className="text-xs text-slate-400 hover:text-[#36B39E] underline cursor-pointer text-left sm:text-right shrink-0"
                >
                  点击查看协议全文
                </button>
              </div>

              {/* Section 3: Payment Method Selection */}
              <div className="rounded-2xl p-5 sm:p-6 mb-5 border border-slate-200/80 bg-white">
                <h2 className="text-sm font-bold text-slate-800 mb-3">选择支付方式</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* WeChat Pay */}
                  <div
                    onClick={() => setPayMethod('wechat')}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-center justify-between ${
                      payMethod === 'wechat'
                        ? 'border-[#36B39E] bg-[#F8FCFB]'
                        : 'border-slate-200/80 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">
                        微
                      </div>
                      <div>
                        <span className="font-medium text-slate-800 block text-xs">微信支付</span>
                        <span className="text-[11px] text-slate-400">微信扫码 / 快捷支付</span>
                      </div>
                    </div>
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      payMethod === 'wechat' ? 'border-[#36B39E] bg-[#36B39E] text-white' : 'border-slate-300'
                    }`}>
                      {payMethod === 'wechat' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                  </div>

                  {/* Alipay */}
                  <div
                    onClick={() => setPayMethod('alipay')}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-center justify-between ${
                      payMethod === 'alipay'
                        ? 'border-[#36B39E] bg-[#F8FCFB]'
                        : 'border-slate-200/80 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm">
                        支
                      </div>
                      <div>
                        <span className="font-medium text-slate-800 block text-xs">支付宝</span>
                        <span className="text-[11px] text-slate-400">支付宝扫码 / 花呗</span>
                      </div>
                    </div>
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      payMethod === 'alipay' ? 'border-[#36B39E] bg-[#36B39E] text-white' : 'border-slate-300'
                    }`}>
                      {payMethod === 'alipay' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Sticky Action Bar */}
              <div className="fixed left-0 right-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 py-3 px-6">
                <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onBack}
                      className="px-4 py-2 rounded-full border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>返回修改方案</span>
                    </button>

                    {onDiscardCurrentService && (
                      <button
                        type="button"
                        onClick={() => setShowDiscardConfirm(true)}
                        className="px-3 py-2 rounded-full border border-rose-200/80 bg-rose-50/60 hover:bg-rose-100 text-rose-600 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                        title="未支付前可作废此服务"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">作废此服务</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="hidden sm:block text-right">
                      <span className="text-[11px] text-slate-400 block">应付总额</span>
                      <span className="text-base font-black text-[#36B39E]">¥{formatMoney(finalPrice)}</span>
                    </div>

                    <button
                      type="button"
                      id="btn-click-pay"
                      onClick={handleStartPayment}
                      className="px-6 py-2.5 rounded-full bg-[#36B39E] hover:bg-[#2AA894] text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>立即支付 ¥{formatMoney(finalPrice)}</span>
                    </button>
                  </div>
                </div>
              </div>

            </div>
          ) : (
            /* ===================================================================== */
            /* ========== STATE 2: PAID REGISTRATION / CUSTODY ACCEPTANCE HUB ====== */
            /* ===================================================================== */
            <div className="space-y-4">
              {/* ==================== BEAUTIFIED WELCOME HERO CARD ==================== */}
              <div className="relative overflow-hidden rounded-2xl p-6 sm:p-7 border border-emerald-200/90 bg-gradient-to-br from-[#F0FDF4]/90 via-white to-[#F0FDF9] shadow-sm">
                {/* Subtle decorative glow accents */}
                <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-100/35 rounded-full blur-3xl -mr-24 -mt-24 pointer-events-none" />
                <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-[#E6F7F2]/40 rounded-full blur-2xl -mb-20 pointer-events-none" />

                <div className="relative z-10">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 pb-5 border-b border-emerald-100/80">
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#2AA894] to-[#36B39E] text-white flex items-center justify-center shadow-md shadow-emerald-600/20 ring-4 ring-emerald-100/90 shrink-0">
                        {isCustody && (!isPaid || !isAgreementSigned) ? (
                          <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
                        ) : (
                          <Check className="w-5 h-5 stroke-[2.8]" />
                        )}
                      </div>
                      <div>
                        <div
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full mb-1.5 border ${
                            isCustody && !isPaid
                              ? 'text-amber-800 bg-amber-50/90 border-amber-200/80'
                              : isCustody && !isAgreementSigned
                              ? 'text-blue-800 bg-blue-50/90 border-blue-200/80'
                              : 'text-emerald-800 bg-emerald-100/80 border-emerald-200/60'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                              isCustody && !isPaid
                                ? 'bg-amber-500'
                                : isCustody && !isAgreementSigned
                                ? 'bg-blue-500'
                                : 'bg-emerald-500'
                            }`}
                          />
                          <span>
                            {isCustody
                              ? !isPaid
                                ? '套餐方案已确认 · 请在下方完成支付与协议签署'
                                : !isAgreementSigned
                                ? '付款已确认 · 请完成下方服务协议签署'
                                : '支付与签约完成 · 官方渠道核验建档中'
                              : '支付成功 · 委托代办已生效'}
                          </span>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                          {isCustody ? '欢迎使用“班步一企通”企业托管服务' : '欢迎使用“班步一企通”服务'}
                        </h1>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <span className="text-xs text-slate-400 font-medium">
                            {isCustody && !isPaid ? '已选方案：' : '已开通服务：'}
                          </span>
                          <span className="text-xs font-bold text-[#1D6C5E] bg-white px-2.5 py-1 rounded-lg border border-[#2AA894]/30 shadow-2xs">
                            {plan.tierName || (plan.selectedTier === 'standard' ? '企业注册服务' : plan.selectedTier === 'bundle_general' ? '全年无忧服务（一般纳税人）' : '全年无忧服务（小规模）')}
                          </span>
                          {plan.selectedAddons && plan.selectedAddons.length > 0 && (
                            <span className="text-xs font-medium text-blue-700 bg-white px-2.5 py-1 rounded-lg border border-blue-200/80 shadow-2xs">
                              含 {plan.selectedAddons.length} 项协助办理服务
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowServiceContentModal(true)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2AA894] hover:text-[#1D6C5E] bg-white hover:bg-emerald-50/50 border border-[#36B39E]/35 px-3 py-1 rounded-lg cursor-pointer transition-all shadow-2xs"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#36B39E]" />
                            <span>服务内容详情</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                          {isCustody && !isPaid && (
                            <button
                              type="button"
                              onClick={onBack}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1D6C5E] bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1 rounded-lg cursor-pointer transition-all shadow-2xs"
                            >
                              <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                              <span>修改套餐</span>
                            </button>
                          )}
                          {(!isCustody || isAgreementSigned) && (
                            <button
                              type="button"
                              onClick={() => setShowAgreementModal(true)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1D6C5E] bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1 rounded-lg cursor-pointer transition-all shadow-2xs"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#36B39E]" />
                              <span>{isCustody ? '查看已签委托单' : '查看委托协议'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-left sm:text-right shrink-0 bg-white/60 sm:bg-transparent p-3 sm:p-0 rounded-xl border border-emerald-100/60 sm:border-0 w-full sm:w-auto">
                      <span className="text-xs text-slate-400 block font-medium">
                        {isCustody && !isPaid
                          ? '应付托管费用（待支付）'
                          : `实付金额（${
                              order?.paymentMethod === 'bank'
                                ? '银行对公转账'
                                : order?.paymentMethod === 'alipay'
                                ? '支付宝'
                                : '微信支付'
                            }）`}
                      </span>
                      <div className="flex items-baseline sm:justify-end gap-0.5 mt-0.5 tabular-nums">
                        <span className="text-sm font-bold text-[#2AA894]">¥</span>
                        <span className="text-2xl sm:text-3xl font-black text-[#1D6C5E] tracking-tight">
                          {formatMoney(isPaid ? (order?.amount ?? finalPrice) : finalPrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Metadata Cards Grid */}
                  <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-white/80 backdrop-blur-xs rounded-xl p-2.5 border border-emerald-100/70 shadow-2xs">
                      <span className="text-[11px] text-slate-400 block font-medium">订单编号</span>
                      <span className="font-semibold text-slate-800 text-xs font-mono mt-0.5 block truncate">
                        {order.orderNo}
                      </span>
                    </div>
                    <div className="bg-white/80 backdrop-blur-xs rounded-xl p-2.5 border border-emerald-100/70 shadow-2xs">
                      <span className="text-[11px] text-slate-400 block font-medium">
                        {isCustody ? '委托联系人' : '经办人姓名'}
                      </span>
                      <span className="font-semibold text-slate-800 text-xs mt-0.5 block truncate">
                        {isCustody ? (custodyInfo?.contactName || order.contactName || '未填写') : order.contactName}
                      </span>
                    </div>
                    <div className="bg-white/80 backdrop-blur-xs rounded-xl p-2.5 border border-emerald-100/70 shadow-2xs">
                      <span className="text-[11px] text-slate-400 block font-medium">
                        {isCustody ? '报表/回执邮箱' : '经办联系电话'}
                      </span>
                      <span className="font-semibold text-slate-800 text-xs mt-0.5 block truncate">
                        {isCustody ? (custodyInfo?.contactEmail || order.contactPhone || '未填写') : order.contactPhone}
                      </span>
                    </div>
                    <div className="bg-white/80 backdrop-blur-xs rounded-xl p-2.5 border border-emerald-100/70 shadow-2xs">
                      <span className="text-[11px] text-slate-400 block font-medium">
                        {isCustody && !isPaid ? '当前状态' : '支付时间'}
                      </span>
                      <span className="font-semibold text-slate-800 text-xs mt-0.5 block truncate tabular-nums">
                        {isCustody && !isPaid ? '待支付与签约' : order.paidAt || '刚刚完成'}
                      </span>
                    </div>
                  </div>

                  {/* Integrated Dedicated Consultant Bar inside Welcome Card */}
                  <div className="mt-3.5 pt-3.5 border-t border-emerald-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100/80 text-[#2AA894] flex items-center justify-center shrink-0">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap min-w-0 text-xs">
                        <span className="font-bold text-slate-800">专属顾问：李经理</span>
                        <span className="text-[10px] text-emerald-800 bg-emerald-100/80 px-1.5 py-0.5 rounded border border-emerald-200 font-medium">
                          企业微信官方认证
                        </span>
                        <span className="text-slate-300 hidden md:inline">·</span>
                        <span className="text-[11px] text-slate-500 hidden sm:inline truncate">
                          {isCustody
                            ? '对付款方式、企业报销开票或协议条款有疑问，可随时扫码咨询'
                            : '专员将在工作时间内主动致电协助申报代办，亦可随时微信沟通'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                      {isCustody && !isPaid && onDiscardCurrentService && (
                        <button
                          type="button"
                          onClick={() => setShowDiscardConfirm(true)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 text-xs font-medium border border-rose-200/80 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>作废此服务</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowWecomModal(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50/80 text-[#1D6C5E] text-xs font-semibold border border-emerald-200/90 shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#2AA894]" />
                        <span>微信扫码咨询</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Requirement 3: Service Checklist & Handling Status */}
              <div className="rounded-2xl p-5 sm:p-6 border border-slate-200/80 bg-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 mb-4 border-b border-slate-100 gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#E6F7F2] flex items-center justify-center text-[#36B39E]">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-800">
                        {isCustody ? '企业托管承接进度与服务清单' : '服务进度状态与办理清单'}
                      </h2>
                    </div>
                  </div>
                  <span className="text-xs text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/70 self-start sm:self-auto font-medium">
                    {isCustody
                      ? !isPaid
                        ? '第 1 步 · 待支付费用'
                        : !isAgreementSigned
                        ? '第 2 步 · 待签署服务协议'
                        : '已承接 · 官方核验建档中'
                      : effectiveSubmitted
                      ? '资料已提交 · 专员初审中'
                      : '申报资料待填报'}
                  </span>
                </div>

                {/* Checklist items list */}
                <div className="space-y-3">
                  {checklistItems.map((item, index) => {
                    const isDone = item.status === 'completed';
                    const isInProgress = item.status === 'in_progress';
                    const isCurrentActive = item.isPrereq && isInProgress;
                    const stepKey = 'stepKey' in item ? item.stepKey : undefined;
                    const isCustodyPayStep = isCustody && stepKey === 'custody_pay';
                    const isCustodySignStep = isCustody && stepKey === 'custody_sign';
                    const isCustodyVerifyStep = isCustody && stepKey === 'custody_verify';

                    return (
                      <div
                        key={stepKey || index}
                        className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                          isCurrentActive
                            ? 'border-emerald-300/90 bg-gradient-to-r from-emerald-50/75 via-[#E6F7F2]/35 to-white shadow-2xs ring-1 ring-emerald-200/50'
                            : isDone
                            ? 'border-emerald-200/80 bg-emerald-50/20'
                            : 'border-slate-200/80 bg-white'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="mt-0.5 shrink-0">
                              {isCurrentActive ? (
                                <div className="w-5 h-5 rounded-full bg-[#2AA894] text-white flex items-center justify-center shadow-xs">
                                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                </div>
                              ) : isDone ? (
                                <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                                  <Check className="w-3 h-3 stroke-[2.5]" />
                                </div>
                              ) : (
                                <div className="w-4 h-4 rounded-full border border-slate-300 bg-white flex items-center justify-center text-[10px] font-medium text-slate-400">
                                  {index + 1}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                {isCurrentActive && (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200/70">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                                    当前进行阶段
                                  </span>
                                )}
                                <span className={`text-xs font-bold ${isCurrentActive ? 'text-slate-800 sm:text-sm' : isDone ? 'text-emerald-900' : 'text-slate-700'}`}>
                                  {item.title}
                                </span>
                                <span className="text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.2 rounded border border-slate-200/60">
                                  {item.dept}
                                </span>
                              </div>
                              <p className={`text-xs mt-0.5 leading-relaxed ${isCurrentActive ? 'text-slate-600' : 'text-slate-400'}`}>
                                {item.desc}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center flex-wrap justify-end">
                            <span className="text-[11px] text-slate-400 tabular-nums">{item.time}</span>

                            {/* Registration action buttons */}
                            {!isCustody && isCurrentActive && !effectiveSubmitted && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onProceedToFillDetails) onProceedToFillDetails();
                                }}
                                className="px-4 py-1.5 rounded-xl bg-[#2AA894] hover:bg-[#1D6C5E] text-white font-bold text-xs shadow-sm hover:shadow transition-all cursor-pointer flex items-center gap-1"
                              >
                                <span>进入资料填报模块</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isCustody && isDone && index === 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onProceedToFillDetails) onProceedToFillDetails();
                                }}
                                className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-[#1D6C5E] font-bold text-xs shadow-2xs transition-all cursor-pointer flex items-center gap-1 shrink-0"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                                <span>查看/修改申报资料</span>
                              </button>
                            )}

                            {/* Custody Step 1: Open Payment Modal (Scan QR / Bank Transfer) */}
                            {isCustodyPayStep && !isPaid && (
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  id="btn-open-custody-scan-modal"
                                  onClick={() => openCustodyPayModal('scan')}
                                  className="px-3.5 py-1.5 rounded-xl bg-[#2AA894] hover:bg-[#1D6C5E] text-white font-bold text-xs shadow-sm transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>扫码支付</span>
                                </button>
                                <button
                                  type="button"
                                  id="btn-open-custody-bank-modal"
                                  onClick={() => openCustodyPayModal('bank')}
                                  className="px-3.5 py-1.5 rounded-xl border border-[#2AA894]/45 bg-[#F2FBF8] hover:bg-[#E4F7F1] text-[#1D6C5E] font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                                >
                                  <Landmark className="w-3.5 h-3.5" />
                                  <span>银行对公转账</span>
                                </button>
                              </div>
                            )}
                            {isCustodyPayStep && isPaid && (
                              <button
                                type="button"
                                onClick={() =>
                                  openCustodyPayModal(order.paymentMethod === 'bank' ? 'bank' : 'scan')
                                }
                                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium text-xs transition-all cursor-pointer shrink-0"
                              >
                                查看付款/报销说明
                              </button>
                            )}

                            {/* Custody Step 2: Sign / View Service Agreement */}
                            {isCustodySignStep && (
                              <button
                                type="button"
                                id="btn-custody-sign-agreement"
                                onClick={() => setShowAgreementModal(true)}
                                className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                                  isAgreementSigned
                                    ? 'border border-emerald-300 bg-white hover:bg-emerald-50 text-[#1D6C5E]'
                                    : isPaid
                                    ? 'bg-[#2AA894] hover:bg-[#1D6C5E] text-white shadow-sm'
                                    : 'border border-[#2AA894]/45 bg-[#F2FBF8] hover:bg-[#E4F7F1] text-[#1D6C5E]'
                                }`}
                              >
                                <PenTool className="w-3.5 h-3.5" />
                                <span>{isAgreementSigned ? '查看已签协议' : '签署服务协议'}</span>
                              </button>
                            )}

                            {/* Custody Step 3: Official verification & edit custody info */}
                            {isCustodyVerifyStep && onEditCustodyInfo && (
                              <button
                                type="button"
                                onClick={onEditCustodyInfo}
                                className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-[#1D6C5E] font-bold text-xs shadow-2xs transition-all cursor-pointer flex items-center gap-1 shrink-0"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                                <span>查看/修改托管登记</span>
                              </button>
                            )}

                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                                isCurrentActive
                                  ? 'bg-emerald-100/70 text-emerald-800 border-emerald-200'
                                  : isDone
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {item.statusLabel}
                            </span>
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Service Completion Footer Note */}
              <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 text-center text-xs text-slate-400">
                <span>客服专班已在线启动 · 办理过程中若有疑问，请随时微信扫码与专属顾问沟通</span>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Discard Confirmation Modal (shared across unpaid registration & unpaid custody) */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4 mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="text-base font-bold text-slate-900 text-center mb-2">
              {isCustody ? '确认作废当前企业托管服务？' : '确认作废当前注册服务？'}
            </h3>
            <p className="text-xs text-slate-500 text-center leading-relaxed mb-6">
              {isCustody
                ? '作废后，当前未支付的托管订单、委托协议及已选方案将被清除。您可以随时重新新增企业服务。'
                : '作废后，当前未支付的订单、委托协议及已选方案将被清除。您可以重新发起新的公司设立服务。'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                再想想
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  if (onDiscardCurrentService) {
                    onDiscardCurrentService();
                  }
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                确认作废
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ============== MODAL: CUSTODY PAYMENT (QR SCAN / BANK) ============== */}
      {/* ===================================================================== */}
      {showCustodyPayModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowCustodyPayModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col p-5 sm:p-6 border border-slate-200/90 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#E6F7F2] text-[#2AA894] flex items-center justify-center">
                  {custodyPayTab === 'scan' ? (
                    <QrCode className="w-4 h-4" />
                  ) : (
                    <Landmark className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    支付企业托管服务费用
                  </h3>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    订单号：{order.orderNo} · 应付金额：
                    <span className="font-bold text-[#1D6C5E]">¥{formatMoney(finalPrice)}.00</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCustodyPayModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="关闭支付弹窗"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="overflow-y-auto pr-1 flex-1 space-y-4">
              {/* Payment Method Tabs */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  id="tab-custody-pay-scan"
                  onClick={() => setCustodyPayTab('scan')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    custodyPayTab === 'scan'
                      ? 'border-[#2AA894] bg-[#F8FCFB] shadow-2xs ring-1 ring-[#2AA894]/25'
                      : 'border-slate-200/80 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        custodyPayTab === 'scan'
                          ? 'bg-[#E6F7F2] text-[#1D6C5E]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">扫码支付</div>
                      <div className="text-[11px] text-[#1D6C5E] truncate">支持公司报销</div>
                    </div>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      custodyPayTab === 'scan'
                        ? 'border-[#2AA894] bg-[#2AA894] text-white'
                        : 'border-slate-300'
                    }`}
                  >
                    {custodyPayTab === 'scan' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                </button>

                <button
                  type="button"
                  id="tab-custody-pay-bank"
                  onClick={() => setCustodyPayTab('bank')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    custodyPayTab === 'bank'
                      ? 'border-[#2AA894] bg-[#F8FCFB] shadow-2xs ring-1 ring-[#2AA894]/25'
                      : 'border-slate-200/80 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        custodyPayTab === 'bank'
                          ? 'bg-[#E6F7F2] text-[#1D6C5E]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Landmark className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">银行对公转账</div>
                      <div className="text-[11px] text-slate-500 truncate">收款账号与备注要求</div>
                    </div>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      custodyPayTab === 'bank'
                        ? 'border-[#2AA894] bg-[#2AA894] text-white'
                        : 'border-slate-300'
                    }`}
                  >
                    {custodyPayTab === 'bank' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                </button>
              </div>

              {custodyPayTab === 'scan' ? (
                /* ===== TAB 1: SCAN QR PAYMENT (REIMBURSABLE) ===== */
                <div className="space-y-4">
                  {/* Reimbursement Info Banner */}
                  <div className="p-3 rounded-xl bg-[#F4FBF9] border border-[#2AA894]/30 flex items-start gap-2.5 text-xs">
                    <Info className="w-4 h-4 text-[#2AA894] shrink-0 mt-0.5" />
                    <div className="leading-relaxed text-slate-700">
                      <span className="font-bold text-[#1D6C5E]">扫码支付可通过公司报销：</span>
                      您可先使用个人微信或支付宝扫码快捷支付，付款完成后平台将提供电子付款回执，并支持开具委托企业抬头的增值税电子发票，方便您直接提交公司财务报销入账。
                    </div>
                  </div>

                  {/* Channel Selector & QR Code */}
                  <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 p-4 flex flex-col items-center text-center space-y-3">
                    <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-white border border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => setCustodyScanChannel('wechat')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          custodyScanChannel === 'wechat'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        微信扫码
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustodyScanChannel('alipay')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          custodyScanChannel === 'alipay'
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        支付宝扫码
                      </button>
                    </div>

                    <div className="w-44 h-44 bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-center relative shadow-2xs">
                      <QrCode className="w-36 h-36 text-slate-800" />
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-2xs flex items-center justify-center">
                          <span
                            className={`text-xs font-bold ${
                              custodyScanChannel === 'wechat' ? 'text-emerald-600' : 'text-blue-600'
                            }`}
                          >
                            {custodyScanChannel === 'wechat' ? '微' : '支'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-0.5 tabular-nums">
                      <div className="text-xl font-black text-[#1D6C5E]">
                        ¥{formatMoney(finalPrice)}.00
                      </div>
                      <p className="text-[11px] text-slate-500">
                        请打开手机{custodyScanChannel === 'wechat' ? '微信' : '支付宝'}扫描上方二维码付款
                        <span className="block text-slate-400 mt-0.5">（演示环境可直接点击下方按钮完成）</span>
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* ===== TAB 2: BANK TRANSFER (ACCOUNT INFO + REMARK REQUIREMENT) ===== */
                <div className="space-y-3.5">
                  <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5 text-[#2AA894]" />
                        <span>对公收款银行账户信息</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            `收款户名：${BANK_RECEIVER.accountName}\n收款账号：${BANK_RECEIVER.accountNo}\n开户银行：${BANK_RECEIVER.bankName}\n联行号：${BANK_RECEIVER.bankCode}\n汇款金额：¥${formatMoney(finalPrice)}.00\n转账备注：${transferRemark}`,
                            '已复制全部收款账户及备注信息'
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D6C5E] bg-white hover:bg-[#E6F7F2] border border-[#2AA894]/35 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                      >
                        <Copy className="w-3 h-3" />
                        <span>一键复制全部信息</span>
                      </button>
                    </div>

                    <div className="space-y-2 text-xs tabular-nums">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400 shrink-0">收款户名</span>
                        <span className="font-semibold text-slate-800 text-right">{BANK_RECEIVER.accountName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400 shrink-0">收款账号</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {BANK_RECEIVER.accountNo}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                BANK_RECEIVER.accountNo.replace(/\s+/g, ''),
                                '已复制收款银行账号'
                              )
                            }
                            className="text-[11px] text-[#2AA894] hover:underline cursor-pointer"
                          >
                            复制
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400 shrink-0">开户银行</span>
                        <span className="font-medium text-slate-800 text-right">{BANK_RECEIVER.bankName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400 shrink-0">银行联行号</span>
                        <span className="font-mono font-medium text-slate-800">{BANK_RECEIVER.bankCode}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                        <span className="text-slate-400 shrink-0">本次应付金额</span>
                        <span className="text-base font-black text-[#1D6C5E]">
                          ¥{formatMoney(finalPrice)}.00
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Crucial Transfer Remark Requirement Box */}
                  <div className="p-3.5 rounded-xl bg-amber-50/85 border border-amber-200/90 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-amber-900 flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>转账备注填写要求（请务必准确填写）</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            transferRemark,
                            '已复制标准转账备注，请粘贴至银行汇款附言栏'
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-white hover:bg-amber-100/70 border border-amber-300 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                      >
                        <Copy className="w-3 h-3" />
                        <span>复制备注内容</span>
                      </button>
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-white border border-amber-200/80 font-mono text-xs font-bold text-slate-800 break-all">
                      {transferRemark}
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-900/90 leading-relaxed">
                      <li>
                        汇款时请在网银「附言 / 备注 / 用途」栏准确填写上述<strong>企业全称 + 订单号</strong>（若字数受限，请至少准确填写订单号 <span className="font-mono font-bold">{order.orderNo}</span>）。
                      </li>
                      <li>
                        请勿留空或仅填“服务费 / 托管费”，以免财务无法正确识别认领而延误服务启动；优先建议使用委托企业对公账户付款，若由个人账户代付，备注中务必写明企业全称。
                      </li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowCustodyPayModal(false)}
                className="px-4 py-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer transition-colors"
              >
                {isPaid ? '关闭' : '稍后支付'}
              </button>
              {!isPaid && (
                <button
                  type="button"
                  id={custodyPayTab === 'scan' ? 'btn-confirm-custody-scan-pay' : 'btn-confirm-custody-bank-pay'}
                  disabled={isProcessingCustodyPay}
                  onClick={() =>
                    handleCustodyCompletePayment(
                      custodyPayTab === 'scan' ? custodyScanChannel : 'bank'
                    )
                  }
                  className="px-5 py-2 rounded-full bg-[#2AA894] hover:bg-[#1D6C5E] text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>
                    {isProcessingCustodyPay
                      ? custodyPayTab === 'scan'
                        ? '正在确认支付结果...'
                        : '正在登记转账信息...'
                      : custodyPayTab === 'scan'
                      ? `确认已完成${custodyScanChannel === 'wechat' ? '微信' : '支付宝'}扫码支付`
                      : '我已完成银行转账，提交核账'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ==================== MODAL: CASHIER / PAY MODAL ===================== */}
      {/* ===================================================================== */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 sm:p-6 border border-slate-200/80 animate-in fade-in zoom-in-95 duration-150 text-center">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <span className="text-xs font-medium text-slate-600">
                收银台 · {payMethod === 'wechat' ? '微信支付' : '支付宝'}
              </span>
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mb-4">
              <span className="text-xs text-slate-400 block mb-0.5">支付金额</span>
              <div className="text-2xl font-black text-[#36B39E]">¥{formatMoney(finalPrice)}</div>
              <span className="text-[11px] text-slate-400 block mt-0.5">订单号：{order?.orderNo}</span>
            </div>

            {/* Simulated QR Box */}
            <div className="w-44 h-44 mx-auto bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center mb-4 relative">
              <QrCode className="w-36 h-36 text-slate-800" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-2xs flex items-center justify-center">
                  <span className="text-xs font-bold text-[#36B39E]">
                    {payMethod === 'wechat' ? '微信' : '支'}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              请打开手机{payMethod === 'wechat' ? '微信' : '支付宝'}扫码完成付款<br />
              <span className="text-[11px] text-slate-400">（演示环境可直接点击下方按钮完成）</span>
            </p>

            <button
              type="button"
              disabled={isProcessingPay}
              onClick={handleCompletePayment}
              className="w-full py-2.5 rounded-full bg-[#36B39E] hover:bg-[#2AA894] text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isProcessingPay ? (
                <span>正在确认支付结果...</span>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>确认支付（¥{formatMoney(finalPrice)}）</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* ==================== MODAL 3: FULL LEGAL AGREEMENT TEXT MODAL =============== */}
      {/* ============================================================================== */}
      {showAgreementModal && (() => {
        const nowDate = new Date();
        const yearStr = nowDate.getFullYear();
        const monthStr = String(nowDate.getMonth() + 1).padStart(2, '0');
        const dayStr = String(nowDate.getDate()).padStart(2, '0');
        const startMonthStr = `${yearStr}年${monthStr}月`;
        const resolvedTaxType =
          plan.selectedTier === 'custody_worry_free_general'
            ? '一般纳税人'
            : plan.selectedTier === 'custody_worry_free_small'
            ? '小规模纳税人'
            : custodyInfo?.taxpayerType || '小规模纳税人';

        const renderCheckOpt = (label: string, checked: boolean) => (
          <span
            key={label}
            className={`inline-flex items-center gap-1 mr-3 ${
              checked ? 'text-[#1D6C5E] font-semibold' : 'text-slate-400'
            }`}
          >
            <span className="text-[11px] leading-none">{checked ? '■' : '□'}</span>
            <span>{label}</span>
          </span>
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col p-5 sm:p-6 border border-slate-200/80 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#E6F7F2] flex items-center justify-center text-[#36B39E]">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-800">
                      {isCustody ? '企业服务委托单（电子委托协议）' : '委托代理服务协议'}
                    </h3>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      协议编号：{order?.orderNo ? `HT-${order.orderNo}` : 'HT-2026-0917-8891'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAgreementModal(false)}
                  className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {isCustody ? (
                <div className="space-y-4 text-xs text-slate-600 leading-relaxed overflow-y-auto pr-2 flex-1">
                  {/* Preamble */}
                  <div className="p-3.5 rounded-xl bg-[#F8FCFB] border border-[#2AA894]/25 space-y-1">
                    <p className="text-slate-700 font-medium">
                      本委托单经委托方在线确认并完成支付（或纸质填写、授权代表签字并加盖公章）后生效，作为双方服务委托、资料授权、费用确认及服务延续的依据。
                    </p>
                    <p className="text-slate-500">
                      适用范围：企业税务/财税托管及相关开户协助服务的委托、授权、资料交接与费用确认（不含新设企业工商注册）。
                    </p>
                  </div>

                  {/* 一、委托方信息 */}
                  <section className="space-y-2">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      一、委托方信息
                    </h4>
                    <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                      <p className="sm:col-span-2">
                        <span className="text-slate-400">委托方（企业名称）：</span>
                        <span className="font-semibold text-slate-800">
                          {custodyInfo?.companyName || '待填写委托企业名称'}（盖章）
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-400">联系人姓名：</span>
                        <span className="font-medium text-slate-800">
                          {custodyInfo?.contactName || order.contactName || '—'}
                        </span>
                      </p>
                      <p className="tabular-nums">
                        <span className="text-slate-400">联系电话：</span>
                        <span className="font-medium text-slate-800">
                          {custodyInfo?.contactPhone || order.contactPhone || '—'}
                        </span>
                      </p>
                      <p className="sm:col-span-2 break-all">
                        <span className="text-slate-400">联系邮箱（接收报表/回执）：</span>
                        <span className="font-medium text-slate-800">{custodyInfo?.contactEmail || '—'}</span>
                      </p>
                      <p className="sm:col-span-2">
                        <span className="text-slate-400">联系地址：</span>
                        <span className="font-medium text-slate-800">{custodyInfo?.contactAddress || '—'}</span>
                      </p>
                      <p>
                        <span className="text-slate-400">法人姓名：</span>
                        <span className="font-medium text-slate-800">{custodyInfo?.legalRepName || '—'}</span>
                      </p>
                      <p className="tabular-nums">
                        <span className="text-slate-400">法人手机号：</span>
                        <span className="font-medium text-slate-800">{custodyInfo?.legalRepPhone || '—'}</span>
                      </p>
                      <p className="sm:col-span-2 font-mono tabular-nums">
                        <span className="text-slate-400 font-sans">法人身份证号：</span>
                        <span className="font-medium text-slate-800">{custodyInfo?.legalRepIdCard || '—'}</span>
                      </p>
                      <p className="sm:col-span-2 text-[11px] text-slate-400 pt-1.5 mt-0.5 border-t border-slate-200/60">
                        备注：营业执照信息、注册地址、法定代表人信息等，以官方渠道核验结果为准。
                      </p>
                    </div>
                  </section>

                  {/* 二、税务类型说明 */}
                  <section className="space-y-1.5">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      二、税务类型说明
                    </h4>
                    <p>税务类型分为：小规模纳税人、一般纳税人。</p>
                    <p>具体适用类型以委托方实际税务登记情况及双方在“本次服务确认”中的勾选为准。</p>
                  </section>

                  {/* 三、服务内容说明 */}
                  <section className="space-y-2">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      三、服务内容说明
                    </h4>
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-800">1. 税务/财税托管服务</p>
                      {isZeroCustody ? (
                        <p>
                          服务默认包含（零申报托管）：全年12个月月度/季度增值税及附加税零申报、企业所得税及个人所得税全员零申报、年度企业所得税汇算清缴（无经营标准版）、申报回执归档与邮箱推送、税务事项提醒、基础税务咨询及工商年报公示指导。
                        </p>
                      ) : (
                        <p>
                          服务默认包含（全年无忧托管）：票据整理及记账、纳税申报、申报回执及账务资料归档、月度基础报表/对账、税务事项提醒及财税基础风险提示、基础税务/财税咨询、发票开具指导、年度汇算清缴及工商年报。
                        </p>
                      )}
                      <p className="text-slate-500">
                        以上服务均限于标准服务范围内。如涉及专项审计、税务稽查配合、历史账务清理、异常处理、专项报告等非标准事项，双方可另行签署补充单、服务确认单或按临时项目收费。
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-800">2. 配套开户协助及专户维护服务</p>
                      <p>
                        按委托方所选套餐及企业当前状态确认结果，提供银行对公账户开通、电子税务局开户、办理社保公积金开户及社保公积金企业专户全年合规状态维护与基数核定指导（注：社保公积金服务不含员工增减员及代缴申报；如需员工社保/公积金增减员、薪资核算等人资托管事项，可另行签署补充服务确认单）。
                      </p>
                    </div>
                  </section>

                  {/* 四、标准服务价格 */}
                  <section className="space-y-2">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      四、标准服务价格
                    </h4>
                    <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2 tabular-nums">
                      <div>
                        <p className="font-semibold text-slate-800">4.1 全年无忧托管套餐（标准服务期限为 1 年）</p>
                        <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-600">
                          <li>基础服务费（必选）：¥1,200 / 年（用于基础账户管理、客户档案维护、服务对接、资料归档、日常提醒及基础咨询等事项）</li>
                          <li>税务/财税托管服务费：小规模纳税人 ¥1,300 / 年（合计 ¥2,500 / 年）；一般纳税人 ¥1,800 / 年（合计 ¥3,000 / 年）</li>
                          <li>套餐配套礼遇：免除银行对公账户开通（原价 ¥400）、电子税务局开户（原价 ¥300）、办理社保公积金开户（原价 ¥300）及社保公积金服务（原价 ¥200）费用</li>
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">4.2 零申报托管套餐（标准服务期限为 1 年）</p>
                        <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-600">
                          <li>企业零申报服务（全年12个月）：¥600 / 年（原价 ¥1,200 / 年）</li>
                          <li>自选单次开户协助：银行对公账户开通 ¥200 / 次、电子税务局开户 ¥100 / 次、办理社保公积金开户 ¥100 / 次</li>
                        </ul>
                      </div>
                      <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                        备注：上述年度托管服务的最小计费单位为年，服务期不足一年的，仍按一年标准收取，不予折算退还。
                      </p>
                    </div>
                  </section>

                  {/* 五、服务资料与授权清单 */}
                  <section className="space-y-2">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      五、服务资料与授权清单
                    </h4>
                    <p>委托方应根据所选服务项目，向受托方提供必要资料及系统授权：</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl border border-slate-200/70 bg-white space-y-1">
                        <p className="font-semibold text-slate-800">5.0 通用资料</p>
                        <ul className="space-y-0.5 text-slate-600">
                          <li>• D0-1 本委托单已在线确认（或填写、签字并盖章）</li>
                          <li>• D0-2 营业执照复印件或电子件</li>
                          <li>• D0-3 法定代表人身份证明材料</li>
                          <li>• D0-4 经办人或联系人信息</li>
                        </ul>
                      </div>
                      <div className="p-3 rounded-xl border border-slate-200/70 bg-white space-y-1">
                        <p className="font-semibold text-slate-800">5.1 税务/财税托管资料</p>
                        <ul className="space-y-0.5 text-slate-600">
                          <li>• D1-1 税务系统授权</li>
                          <li>• D1-2 银行流水、回单或相关查询授权</li>
                          <li>• D1-3 近期财务数据及账务资料</li>
                          <li>• D1-4 发票、合同、票据等记账所需资料</li>
                          <li>• D1-5 存量接管所需的历史申报、账务及税务资料</li>
                        </ul>
                      </div>
                    </div>
                  </section>

                  {/* 六、责任与说明 */}
                  <section className="space-y-1.5">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      六、责任与说明
                    </h4>
                    <ol className="list-decimal pl-4 space-y-1.5 text-slate-600">
                      <li>委托方应保证其提供的资料、信息、数据真实、准确、完整、及时。如因资料错误、遗漏、延迟或授权不完整导致申报、缴费、办理事项延误或产生风险的，由委托方自行承担相应责任。</li>
                      <li>委托方应根据受托方服务需要，及时完成系统授权、资料提交、信息确认、费用支付等配合事项。</li>
                      <li>受托方根据委托方勾选的服务范围提供相应托管服务，并按约定周期交付申报回执、明细、报表或其他服务资料。</li>
                      <li>受托方仅在委托方提供资料及授权完整、有效的基础上开展服务。因委托方未及时提供资料、未完成确认、未按时支付相关款项或系统原因导致事项无法办理的，受托方不承担由此产生的责任。</li>
                      <li>如涉及 UKey、U 盾、账号、密码、电子印章等介质或权限代管，双方应另行签署《介质交接确认》或类似文件，并明确交接内容、使用范围及保管责任。</li>
                      <li>双方应对在服务过程中知悉或取得的企业经营信息、财务数据、税务资料、人员信息、系统账号、授权信息及其他非公开信息予以保密，并采取合理措施保障相关资料和信息安全。未经对方同意，任何一方不得向无关第三方披露、提供、转让或用于本委托单约定服务范围以外的用途，但法律法规、主管部门要求、系统办理要求或履行本委托单所必需的情形除外。服务终止后，本条保密义务仍继续有效。</li>
                      <li>本委托单未尽事项，双方可另行签署补充单、服务确认单或其他书面文件。补充文件与本委托单具有同等效力。</li>
                      <li>本委托单约定的服务时长届满后，如双方未书面提出终止，且委托方继续接受服务、提交资料、使用系统授权或支付相关费用的，视为双方同意按标准服务价格及标准服务期限继续延续服务，双方无需另行签署新的委托单。</li>
                      <li>服务费一经收取不予退还，委托方如需终止服务，应提前与受托方沟通，并完成资料交接、费用结算、授权解除等相关事项。服务终止前已发生或已办理的服务事项，双方仍应按实际情况完成确认及结算。</li>
                      <li>因法律法规、政策口径、主管部门要求、系统规则或第三方平台规则调整，导致服务内容、办理流程、资料要求发生变化的，双方应按届时实际要求配合调整。</li>
                      <li>本委托单未列明费用按实际发生情况另行确认并结算。</li>
                    </ol>
                  </section>

                  {/* 七、企业状态及协助事项确认 */}
                  <section className="space-y-2">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      七、企业状态及协助事项确认
                    </h4>
                    <p>为便于确认后续服务承接范围，委托方确认企业当前状态如下：</p>
                    <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2">
                      <div>
                        <span className="font-medium text-slate-800 mr-2">1. 银行基本户开户：</span>
                        {renderCheckOpt('已完成', custodyInfo?.bankAccountStatus === '已完成')}
                        {renderCheckOpt('未完成，需协助办理', custodyInfo?.bankAccountStatus === '未完成，需协助办理')}
                        {renderCheckOpt('未完成，自行办理', custodyInfo?.bankAccountStatus === '未完成，自行办理')}
                      </div>
                      <div>
                        <span className="font-medium text-slate-800 mr-2">2. 税务报道：</span>
                        {renderCheckOpt('已完成', custodyInfo?.taxRegistrationStatus === '已完成')}
                        {renderCheckOpt('未完成，需协助办理', custodyInfo?.taxRegistrationStatus === '未完成，需协助办理')}
                        {renderCheckOpt('未完成，自行办理', custodyInfo?.taxRegistrationStatus === '未完成，自行办理')}
                      </div>
                      <div>
                        <span className="font-medium text-slate-800 mr-2">3. 税务类型：</span>
                        {renderCheckOpt('小规模纳税人', custodyInfo?.taxpayerType === '小规模纳税人')}
                        {renderCheckOpt('一般纳税人', custodyInfo?.taxpayerType === '一般纳税人')}
                        {renderCheckOpt('尚未确认', custodyInfo?.taxpayerType === '尚未确认')}
                      </div>
                      <div>
                        <span className="font-medium text-slate-800 mr-2">4. 社保单位开户：</span>
                        {renderCheckOpt('已完成', custodyInfo?.socialSecurityStatus === '已完成')}
                        {renderCheckOpt('未完成，需协助办理', custodyInfo?.socialSecurityStatus === '未完成，需协助办理')}
                        {renderCheckOpt('未完成，自行办理', custodyInfo?.socialSecurityStatus === '未完成，自行办理')}
                        {renderCheckOpt('暂不需要', custodyInfo?.socialSecurityStatus === '暂不需要')}
                      </div>
                      <div>
                        <span className="font-medium text-slate-800 mr-2">5. 公积金单位开户：</span>
                        {renderCheckOpt('已完成', custodyInfo?.housingFundStatus === '已完成')}
                        {renderCheckOpt('未完成，需协助办理', custodyInfo?.housingFundStatus === '未完成，需协助办理')}
                        {renderCheckOpt('未完成，自行办理', custodyInfo?.housingFundStatus === '未完成，自行办理')}
                        {renderCheckOpt('暂不需要', custodyInfo?.housingFundStatus === '暂不需要')}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      说明：如上述事项尚未完成，可能影响后续税务/财税托管服务的开展。委托方选择由受托方协助办理的，应按要求提供资料，并完成授权、签字、盖章、实名认证等配合事项。具体办理结果以银行、税务、人社、公积金等相关部门或系统审核结果为准。
                    </p>
                  </section>

                  {/* 八、本次服务确认 */}
                  <section className="space-y-2">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      八、本次服务确认
                    </h4>
                    <div className="p-3.5 rounded-xl bg-[#F8FCFB] border border-[#2AA894]/25 space-y-2 tabular-nums">
                      <div>
                        <span className="text-slate-500 block mb-1">本次确认套餐及服务项目（{plan.tierName}）：</span>
                        <div className="space-y-1 pl-1">
                          {items.map((it) => (
                            <div key={it.id} className="flex items-center justify-between gap-2 text-slate-700">
                              <span>
                                <span className="text-[#1D6C5E] mr-1.5">■</span>
                                {it.name}
                              </span>
                              <span className={it.price === 0 ? 'text-[#2AA894] font-semibold' : 'font-semibold text-slate-800'}>
                                {it.price === 0 ? '免除' : `¥${formatMoney(it.price)}.00`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="pt-2 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-y-1.5 gap-x-6">
                        <div className="sm:col-span-2">
                          <span className="text-slate-500 mr-2">税务类型：</span>
                          {renderCheckOpt('小规模纳税人', resolvedTaxType === '小规模纳税人')}
                          {renderCheckOpt('一般纳税人', resolvedTaxType === '一般纳税人')}
                          {resolvedTaxType === '尚未确认' && renderCheckOpt('尚未确认', true)}
                        </div>
                        <div>
                          <span className="text-slate-500">托管起始月份：</span>
                          <span className="font-semibold text-slate-800">{startMonthStr}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">服务时长：</span>
                          <span className="font-semibold text-slate-800">12 个月（1年标准服务期）</span>
                        </div>
                        <div>
                          <span className="text-slate-500">参考原价合计：</span>
                          <span className="text-slate-500 line-through">¥{formatMoney(totalOriginal)}.00</span>
                        </div>
                        <div>
                          <span className="text-slate-500">本次实付金额：</span>
                          <span className="font-bold text-[#1D6C5E]">¥{formatMoney(finalPrice)}.00</span>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* 九、签署盖章 */}
                  <section className="space-y-2 pb-1">
                    <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] border-l-2 border-[#2AA894] pl-2">
                      九、签署确认
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl border border-slate-200/70 bg-white space-y-1">
                        <p className="font-semibold text-slate-800">
                          委托方（盖章）：{custodyInfo?.companyName || '—'}
                        </p>
                        <p className="text-slate-500">
                          授权代表/经办人：{custodyInfo?.contactName || order.contactName || '—'}
                        </p>
                        <p className="text-slate-400 tabular-nums">
                          日期：{yearStr} 年 {monthStr} 月 {dayStr} 日
                        </p>
                      </div>
                      <div className="p-3 rounded-xl border border-slate-200/70 bg-white space-y-1">
                        <p className="font-semibold text-slate-800">受托方（盖章）：班步企业管理服务有限公司</p>
                        <p className="text-slate-500">经办人：班步一企通专属服务顾问</p>
                        <p className="text-slate-400 tabular-nums">
                          日期：{yearStr} 年 {monthStr} 月 {dayStr} 日
                        </p>
                      </div>
                    </div>
                  </section>
                </div>
              ) : (
                <div className="space-y-3.5 text-xs text-slate-600 leading-relaxed max-h-[55vh] overflow-y-auto pr-2">
                  <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/70">
                    <p className="font-medium text-slate-800 mb-0.5">委托方（甲方）：{order.contactName || '林楚天'}（经办代表）</p>
                    <p className="font-medium text-slate-800">受托方（乙方）：班步企业管理服务有限公司</p>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-800 text-xs mb-1">第一条 委托事项与服务范围</h4>
                    <p>
                      1.1 甲方因投资创业需要，正式委托乙方代为办理新设企业相关政务设立及财税建账服务。
                    </p>
                    <p>
                      1.2 乙方代办事项包含：拟定合规企业名称申报、起草公司章程及股东会决议、政务网申材料编制送审、辅导股东与法定代表人电子人脸签名、线下领办纸质营业执照正副本原件、公安特行芯片印章刻制备案，以及后续银行对公绿色开户预约及财税托管服务。
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-800 text-xs mb-1">第二条 费用结算与支付</h4>
                    <p>
                      2.1 委托代办费用总计人民币 ¥{formatMoney(finalPrice)} 元整（含政务代办费、印章刻制及相应财税服务费）。
                    </p>
                    <p>
                      2.2 乙方承诺收费明细公开透明，绝无任何巧立名目的二次隐形加价。
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-800 text-xs mb-1">第三条 服务时效与不成功全额退费承诺</h4>
                    <p>
                      3.1 乙方承诺自甲方及全体股东完成电子实名认证签署之日起，一般于 1~3 个工作日内办结纸质营业执照。
                    </p>
                    <p>
                      3.2 若非因甲方提供虚假身份资料或政策不可抗力、而因乙方原因导致设立不通过的，乙方承诺 100% 全额退还已收代办费用。
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-800 text-xs mb-1">第四条 商业保密与个人信息安全</h4>
                    <p>
                      4.1 乙方严格遵照《个人信息保护法》及《网络安全法》，对甲方提供的股东身份证、住所信息及商业计划承担保密责任。
                    </p>
                  </div>
                </div>
              )}

              <div className="pt-3.5 mt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                {isCustody && !isAgreementSigned ? (
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={signConfirmChecked}
                      onChange={(e) => setSignConfirmChecked(e.target.checked)}
                      className="w-4 h-4 text-[#36B39E] border-slate-300 rounded focus:ring-[#36B39E] cursor-pointer shrink-0"
                    />
                    <span>我已确认上述《企业服务委托单》内容与费用无误，同意电子签署生效</span>
                  </label>
                ) : (
                  <div className="text-xs text-emerald-700 font-medium">
                    {isCustody && isAgreementSigned
                      ? `已电子签署生效（签署时间：${agreementSignedAt || '已完成'}）`
                      : ''}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {isCustody && !isAgreementSigned ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowAgreementModal(false)}
                        className="px-4 py-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer transition-colors"
                      >
                        暂不签署
                      </button>
                      <button
                        type="button"
                        id="btn-confirm-sign-custody-agreement"
                        onClick={() => {
                          if (!signConfirmChecked) {
                            showToast('请先勾选确认同意《企业服务委托单》内容');
                            return;
                          }
                          setHasAgreed(true);
                          if (onSignAgreement) {
                            onSignAgreement();
                          }
                          setShowAgreementModal(false);
                          showToast(
                            isPaid
                              ? '《企业服务委托单》签署成功！官方渠道核验与托管建档已启动'
                              : '《企业服务委托单》已签署！请完成第 1 步付款以启动官方核验建档'
                          );
                        }}
                        className="px-5 py-2 rounded-full bg-[#2AA894] hover:bg-[#1D6C5E] text-white text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>确认并签署服务协议</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setHasAgreed(true);
                        setShowAgreementModal(false);
                      }}
                      className="px-5 py-2 rounded-full bg-[#36B39E] hover:bg-[#2AA894] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      {isPaid || isAgreementSigned ? '关闭' : '我已阅读并同意签署'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* ================= MODAL 4: SERVICE DETAILS CONTENT MODAL ================ */}
      {/* ========================================================================= */}
      {showServiceContentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200/80 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#E6F7F2] text-[#36B39E] flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-800">“班步一企通”服务内容与交付清单</h3>
                  <span className="text-[11px] text-slate-400">
                    当前开通套餐：{plan.tierName || (plan.selectedTier === 'standard' ? '企业注册服务' : plan.selectedTier === 'bundle_general' ? '全年无忧服务（一般纳税人）' : '全年无忧服务（小规模）')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowServiceContentModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-slate-600 leading-relaxed max-h-[60vh] overflow-y-auto pr-2">
              {/* Plan highlight card */}
              <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800 text-xs sm:text-sm">
                      {plan.tierName || (plan.selectedTier === 'standard' ? '企业注册服务' : plan.selectedTier === 'bundle_general' ? '全年无忧服务（一般纳税人）' : '全年无忧服务（小规模）')}
                    </span>
                    <span className="text-[10px] font-medium text-[#2AA894] bg-white px-2 py-0.5 rounded border border-[#36B39E]/20">
                      生效中
                    </span>
                  </div>
                  <p className="text-slate-400 text-xs mt-0.5">
                    {isCustody
                      ? isZeroCustody
                        ? '不含公司注册 · 包含全年12个月按期零申报、年度汇算清缴、工商年报指导及已选协助开户服务'
                        : '不含公司注册 · 包含全年12个月财务代理记账报税、年度汇算清缴、工商年报及银行/税务/社保公积金开户协助'
                      : plan.selectedTier === 'standard'
                      ? '包含：全程政务网申代办、营业执照正副本原件领办、公安备案防伪芯片印章全套5枚及市监规费全免'
                      : '包含：【企业注册服务】全套（执照正副本+芯片5章+规费全免）及全年12个月记账报税托管'}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span className="text-slate-400 text-[11px] block">结算金额</span>
                  <span className="text-lg font-black text-[#36B39E]">¥{formatMoney(order?.amount ?? finalPrice)}</span>
                </div>
              </div>

              {/* Service Items Table */}
              <div>
                <h4 className="font-bold text-slate-800 text-xs mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#36B39E]" />
                  <span>服务项目明细及服务标准</span>
                </h4>
                <div className="border border-slate-200/80 rounded-xl overflow-hidden divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <div key={item.id || idx} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#36B39E] shrink-0 mt-0.5" />
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-slate-800 text-xs">{item.name}</span>
                            {item.tag && (
                              <span className="text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200/60">
                                {item.tag}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400 block mt-0.5">{item.desc}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-medium text-xs pl-5 sm:pl-0">
                        {item.price === 0 ? (
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="text-[#2AA894] font-semibold">免除</span>
                            <span className="text-slate-400 line-through text-[11px]">¥{formatMoney(item.originalPrice)}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="text-slate-800">¥{formatMoney(item.price)}</span>
                            {item.originalPrice > item.price && (
                              <span className="text-slate-400 line-through text-[11px]">¥{formatMoney(item.originalPrice)}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Deliverables */}
              <div>
                <h4 className="font-bold text-slate-800 text-xs mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#36B39E]" />
                  <span>办结实体与电子交付清单</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {(plan.deliverables || [
                    '营业执照正本、副本原件（政务印制镭射防伪防复制）',
                    '公安备案特行芯片印章5枚（公章、财务章、发票章、合同章、法人章）',
                    '印章公安系统特行备案证明书与芯片编码凭证',
                    '公司章程原件与股东会决议标准备案文本',
                    '电子税务局开户账套档案与纳税人申报回执',
                    '单位社保、住房公积金独立专户编号凭证'
                  ]).map((del, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-slate-50/70 border border-slate-200/70 flex items-center gap-1.5 text-slate-700">
                      <Check className="w-3.5 h-3.5 text-[#36B39E] shrink-0 stroke-[2.5]" />
                      <span className="text-[11px]">{del}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Policy notes */}
              <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 text-[11px]">
                <strong>服务保障承诺：</strong>所选套餐与增值服务已完全缴清，绝无任何二次巧立名目加价；办结物料顺丰安全包邮寄达。
              </div>
            </div>

            <div className="pt-3.5 mt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowServiceContentModal(false)}
                className="px-5 py-2 rounded-full bg-[#36B39E] hover:bg-[#2AA894] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* ==================== MODAL: WECOM CONSULTANT QR CODE ========================= */}
      {/* ============================================================================== */}
      {showWecomModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xs w-full p-5 border border-slate-200 animate-in fade-in zoom-in-95 duration-150 text-center">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#2AA894]" />
                <span className="text-xs font-bold text-slate-800">专属顾问企业微信</span>
              </div>
              <button
                type="button"
                onClick={() => setShowWecomModal(false)}
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-36 h-36 mx-auto bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex flex-col items-center justify-center my-2">
              <QrCode className="w-28 h-28 text-slate-800" />
            </div>
            <p className="text-xs font-semibold text-slate-800 mt-2">李经理 · 资深设立顾问</p>
            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60 inline-block mt-1">企业微信官方认证</span>
            <p className="text-[11px] text-slate-400 mt-2">微信扫一扫添加，专属顾问全程跟进代办</p>
          </div>
        </div>
      )}

    </div>
  );
};
