'use client';

import React, { useState, useEffect } from 'react';
import axios from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  CreditCard,
  CheckCircle,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Printer,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import DocumentHeader from '@/components/DocumentHeader';
import { printDocumentElement } from '@/utils/documentPrint';
import { loadRazorpayScript } from '@/utils/razorpay';

const StudentFees = () => {
  const [feeData, setFeeData] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payingKey, setPayingKey] = useState('');
  const [expandedMonth, setExpandedMonth] = useState(null);
  const [viewReceipt, setViewReceipt] = useState(null);

  useEffect(() => {
    fetchFee();
  }, []);

  const fetchFee = async () => {
    try {
      const res = await axios.get('/fee/student');
      setFeeData(res.data.fee);
      setSchoolConfig(res.data.schoolConfig);
      const unpaid = res.data.fee?.monthlyFees?.find((m) => m.status !== 'Paid');
      if (unpaid) setExpandedMonth(unpaid.month);
    } catch {
      toast.error('Failed to fetch fee status');
    } finally {
      setLoading(false);
    }
  };

  const handlePayViaRazorpay = async ({
    month = 'All Dues',
    amount,
    selectedCharges = [],
    paymentScope = 'month',
    upiId = '',
    requestId = '',
    keyTag = 'all',
  }) => {
    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return toast.error('No pending due amount to pay.');
    }

    setPayingKey(keyTag);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        toast.error('Could not load Razorpay Checkout. Please check your internet connection.');
        setPayingKey('');
        return;
      }

      const orderRes = await axios.post('/fee/razorpay/create-order', {
        month,
        amount: payAmount,
        selectedCharges,
        paymentScope,
      });

      const {
        orderId,
        amount: razorpayAmount,
        currency,
        keyId,
        student,
      } = orderRes.data;

      const options = {
        key: keyId,
        amount: razorpayAmount,
        currency: currency || 'INR',
        name: schoolConfig?.name || 'School Management System',
        description:
          month === 'All Dues'
            ? `Fee Dues Payment (${student?.rollNum || ''})`
            : `${month} Fee Payment (${student?.rollNum || ''})`,
        order_id: orderId,
        prefill: {
          name: student?.name || '',
          email: student?.email || '',
          contact: student?.phone || '',
          ...(upiId ? { vpa: upiId, method: 'upi' } : {}),
        },
        theme: {
          color: '#1A6EC4',
        },
        handler: async (response) => {
          try {
            const verifyRes = await axios.post('/fee/razorpay/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              month,
              selectedCharges,
              paymentMethod: upiId ? 'UPI' : 'Online',
              upiId,
              requestId,
            });
            toast.success(verifyRes.data?.message || 'Payment successful!');
            await fetchFee();
          } catch (err) {
            toast.error(
              err.response?.data?.message ||
                'Payment captured but ledger verification failed. Contact Admission Cell.'
            );
          } finally {
            setPayingKey('');
          }
        },
        modal: {
          ondismiss: () => {
            setPayingKey('');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        toast.error(resp.error?.description || 'Razorpay payment failed');
        setPayingKey('');
      });
      rzp.open();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to initiate Razorpay payment');
      setPayingKey('');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Paid':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Partial':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-rose-50 text-rose-600 border-rose-200';
    }
  };

  const printReceipt = () => {
    printDocumentElement(
      'fee-receipt-content',
      `Fee-Receipt-${feeData?.student?.rollNum || viewReceipt?._id?.slice(-6) || 'REC'}`
    );
  };

  if (loading) return <Loader fullScreen text="Loading Academic Fee Ledger..." />;

  if (!feeData) {
    return (
      <DashboardPanel title="Student Fee Ledger">
        <div className="py-12 text-center space-y-2">
          <AlertCircle className="mx-auto text-slate-300" size={40} />
          <h2 className="text-[16px] font-semibold text-slate-800">No Fee Structure Found</h2>
          <p className="text-[13px] text-slate-500">
            Please contact the Admission Cell to initialize your monthly fee records.
          </p>
        </div>
      </DashboardPanel>
    );
  }

  const pendingUpiRequests = (feeData.upiRequests || []).filter((r) => r.status === 'Pending');
  const payableNowAmount =
    feeData.totalDue > 0 ? feeData.totalDue : feeData.totalYearlyDue;

  return (
    <div className="space-y-5 pb-10">
      {/* CampusGrid 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Fees Paid"
          value={`₹${Number(feeData.totalPaid || 0).toLocaleString()}`}
          subtitle={`Session ${feeData.academicYear}`}
          icon={CheckCircle}
        />
        <KpiGradientCard
          variant="coral"
          title="Current Due Till Date"
          value={`₹${Number(feeData.totalDue || 0).toLocaleString()}`}
          subtitle={
            feeData.totalDue > 0 ? 'Pending monthly balance' : 'No overdue monthly balance'
          }
          icon={AlertCircle}
        />
        <KpiGradientCard
          variant="royal"
          title="RAZORPAY ONLINE PAY"
          description={
            payableNowAmount > 0
              ? `Pay ₹${payableNowAmount.toLocaleString()} instantly via UPI, Cards, or Netbanking.`
              : 'All fee dues for this session are cleared.'
          }
          icon={CreditCard}
          onClick={
            payableNowAmount > 0
              ? () =>
                  handlePayViaRazorpay({
                    month: 'All Dues',
                    amount: payableNowAmount,
                    paymentScope: 'all-dues',
                    keyTag: 'top-kpi',
                  })
              : undefined
          }
        />
        <KpiGradientCard
          variant="amber"
          title="Yearly Balance"
          value={`₹${Number(feeData.totalYearlyDue || 0).toLocaleString()}`}
          subtitle={`Base Monthly: ₹${Number(feeData.baseMonthlyFee || 0).toLocaleString()}`}
          icon={Wallet}
        />
      </div>

      {/* Pending UPI / Payment Requests Sent by Admission Cell */}
      {pendingUpiRequests.length > 0 && (
        <DashboardPanel title="Pending Payment Requests from Admission Cell">
          <div className="space-y-2.5 text-left">
            {pendingUpiRequests.map((reqItem) => (
              <div
                key={reqItem.requestId}
                className="p-3.5 bg-[#F0F7FF] border border-[#CFE4FB] rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded bg-white text-[#1A6EC4] border border-[#CFE4FB] shrink-0">
                    <Smartphone size={16} />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold text-[#0A4A8F]">
                      ₹{reqItem.amount} requested for {reqItem.month}
                    </div>
                    <div className="text-[11.5px] text-slate-600 mt-0.5">
                      {reqItem.upiId ? `UPI ID: ${reqItem.upiId} • ` : ''}
                      Request #{reqItem.requestId} •{' '}
                      {new Date(reqItem.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {reqItem.paymentLinkUrl && (
                    <a
                      href={reqItem.paymentLinkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-[#1A6EC4] rounded text-[12px] font-semibold"
                    >
                      Open Link
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={payingKey === reqItem.requestId}
                    onClick={() =>
                      handlePayViaRazorpay({
                        month: reqItem.month,
                        amount: reqItem.amount,
                        selectedCharges: reqItem.selectedCharges || [],
                        paymentScope: 'month',
                        upiId: reqItem.mode === 'collect' ? reqItem.upiId : '',
                        requestId: reqItem.requestId,
                        keyTag: reqItem.requestId,
                      })
                    }
                    className="px-3.5 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <CreditCard size={13} />
                    {payingKey === reqItem.requestId ? 'Opening...' : `Pay ₹${reqItem.amount}`}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </DashboardPanel>
      )}

      {/* Main 2-Column Ledger & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <DashboardPanel
            title="Monthly Payment Schedule"
            rightSlot={
              payableNowAmount > 0 && (
                <button
                  type="button"
                  disabled={payingKey === 'header-all'}
                  onClick={() =>
                    handlePayViaRazorpay({
                      month: 'All Dues',
                      amount: payableNowAmount,
                      paymentScope: 'all-dues',
                      keyTag: 'header-all',
                    })
                  }
                  className="px-3.5 py-1.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck size={14} />
                  {payingKey === 'header-all'
                    ? 'Processing...'
                    : `Pay ${feeData.totalDue > 0 ? 'Current Dues' : 'Balance'} (₹${payableNowAmount})`}
                </button>
              )
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-left">
              {feeData.monthlyFees.map((m, idx) => {
                const monthTotal = m.charges.reduce((acc, c) => acc + c.amount, 0);
                const remaining = Math.max(0, monthTotal - m.paidAmount);
                const isExpanded = expandedMonth === m.month;

                return (
                  <div
                    key={idx}
                    className={`rounded border transition-all overflow-hidden flex flex-col h-fit ${
                      isExpanded
                        ? 'border-[#1A6EC4] bg-white shadow-xs'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div
                      onClick={() => setExpandedMonth(isExpanded ? null : m.month)}
                      className={`px-4 py-3 cursor-pointer select-none transition-colors ${
                        isExpanded ? 'bg-[#F0F7FF]' : 'bg-slate-50/70 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="text-[14.5px] font-semibold text-slate-800">{m.month}</h3>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Due: {new Date(m.dueDate).toLocaleDateString()}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border ${getStatusColor(
                            m.status
                          )}`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <div className="flex justify-between items-end mt-2.5">
                        <div>
                          <div className="text-[10.5px] text-slate-400">Monthly Total</div>
                          <div className="text-[16px] font-bold text-slate-800">₹{monthTotal}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          {remaining > 0 && (
                            <span className="text-[11.5px] font-semibold text-rose-600">
                              Due ₹{remaining}
                            </span>
                          )}
                          {isExpanded ? (
                            <ChevronUp size={16} className="text-[#1A6EC4]" />
                          ) : (
                            <ChevronDown size={16} className="text-slate-400" />
                          )}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 space-y-3 border-t border-slate-100">
                        <div className="space-y-1.5">
                          <h4 className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">
                            Fee Breakdown
                          </h4>
                          {m.charges.map((c, ci) => (
                            <div
                              key={ci}
                              className={`flex justify-between items-center py-1.5 px-2.5 rounded border text-[12px] ${
                                c.status === 'Paid'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {c.status === 'Paid' && (
                                  <CheckCircle className="text-emerald-600 shrink-0" size={12} />
                                )}
                                <div className="truncate">
                                  <div className="font-medium truncate">{c.name}</div>
                                  {c.description && (
                                    <div className="text-[10px] text-slate-400 truncate">
                                      {c.description}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="font-semibold ml-2">₹{c.amount}</div>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-dashed border-slate-200">
                          <div className="flex justify-between text-[11px] font-medium mb-1">
                            <span className="text-slate-500">Paid: ₹{m.paidAmount}</span>
                            <span className="text-[#1A6EC4] font-semibold">
                              Remaining: ₹{remaining}
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                m.status === 'Paid' ? 'bg-[#26BFA3]' : 'bg-[#1A6EC4]'
                              }`}
                              style={{
                                width: `${
                                  monthTotal > 0 ? Math.min(100, (m.paidAmount / monthTotal) * 100) : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>

                        {remaining > 0 && (
                          <button
                            type="button"
                            disabled={payingKey === `month-${m.month}`}
                            onClick={() =>
                              handlePayViaRazorpay({
                                month: m.month,
                                amount: remaining,
                                selectedCharges: m.charges
                                  .filter((c) => c.status !== 'Paid')
                                  .map((c) => c._id),
                                paymentScope: 'month',
                                keyTag: `month-${m.month}`,
                              })
                            }
                            className="w-full py-2 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                          >
                            <CreditCard size={13} />
                            {payingKey === `month-${m.month}`
                              ? 'Launching Razorpay...'
                              : `Pay ₹${remaining} Online (UPI / Card)`}
                          </button>
                        )}

                        {m.lastPaymentDate && (
                          <div className="text-[10.5px] text-center text-slate-400">
                            Last payment on {new Date(m.lastPaymentDate).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </DashboardPanel>
        </div>

        {/* Transaction History Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <DashboardPanel title="Recent Payments & Receipts">
            {(feeData.transactions || []).length > 0 ? (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded text-left">
                {[...feeData.transactions].reverse().map((txn, tIdx) => (
                  <div
                    key={txn._id || tIdx}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-800">
                        ₹{txn.amount} — {txn.month}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {new Date(txn.date).toLocaleDateString()} • {txn.paymentMethod}
                        {txn.razorpayPaymentId ? ` • ${txn.razorpayPaymentId}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewReceipt(txn)}
                      className="p-1.5 bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white rounded transition cursor-pointer shrink-0"
                      title="View Receipt"
                    >
                      <IndianRupee size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-slate-400 space-y-2">
                <Clock className="mx-auto text-slate-300" size={28} />
                <p className="text-[12.5px]">No transactions found</p>
              </div>
            )}
          </DashboardPanel>

          <div className="bg-white border border-slate-200 rounded-md p-4 text-left space-y-2">
            <div className="flex items-center gap-2 text-[#0A4A8F] font-semibold text-[13px]">
              <ShieldCheck size={16} /> Secure Online Fee Desk
            </div>
            <p className="text-[12px] text-slate-500 leading-relaxed">
              Payments made via Razorpay (UPI, Debit/Credit Card, Netbanking) automatically update
              your monthly fee schedule and generate an instant digital receipt.
            </p>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      {viewReceipt && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-[120] flex justify-center modal-overlay-safe"
          onClick={() => setViewReceipt(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div id="fee-receipt-content" className="p-6 space-y-5 text-left">
              <DocumentHeader
                schoolConfig={schoolConfig}
                docType="OFFICIAL FEE RECEIPT"
                docNumber={`RCP-${viewReceipt._id?.slice(-8).toUpperCase() || 'TXN'}`}
                docDate={new Date(viewReceipt.date).toLocaleDateString()}
                statusLabel="PAID"
                statusTone="teal"
                sessionLabel={feeData.academicYear}
                compact
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] border border-slate-200 rounded p-3 text-[12px]">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Student</div>
                  <div className="font-bold text-slate-900">{feeData.student?.name}</div>
                  <div className="text-[11px] text-slate-600">
                    Roll #{feeData.student?.rollNum} • Class{' '}
                    {feeData.student?.sClass?.grade}-{feeData.student?.sClass?.section}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Payment Mode</div>
                  <div className="font-bold text-slate-800">{viewReceipt.paymentMethod}</div>
                  <div className="text-[11px] text-slate-500">Month: {viewReceipt.month}</div>
                </div>
              </div>

              <div className="border border-slate-200 rounded overflow-hidden">
                <div className="bg-[#0A4A8F] text-white px-3.5 py-2 flex justify-between text-[10.5px] font-bold uppercase tracking-wider">
                  <span>Particulars</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="p-3.5 space-y-2.5 bg-white">
                  <div className="flex justify-between text-[12.5px]">
                    <span className="font-medium text-slate-700">
                      Fee Payment ({viewReceipt.month})
                    </span>
                    <span className="font-semibold text-slate-900">
                      ₹{Number(viewReceipt.amount || 0).toLocaleString()}
                    </span>
                  </div>
                  {viewReceipt.razorpayPaymentId && (
                    <div className="text-[11px] text-slate-500">
                      Razorpay Payment ID:{' '}
                      <span className="font-mono">{viewReceipt.razorpayPaymentId}</span>
                    </div>
                  )}
                  {viewReceipt.remarks && (
                    <div className="text-[11px] text-slate-500">
                      Remarks: {viewReceipt.remarks}
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                    <span className="text-[12px] font-bold text-slate-800 uppercase">Total Paid</span>
                    <span className="text-[16px] font-bold text-[#0A4A8F]">
                      ₹{Number(viewReceipt.amount || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-200 flex justify-between items-end text-[10px] text-slate-500">
                <span>Digitally Verified via CampusGrid ERP</span>
                <div className="text-right">
                  <div className="w-36 border-b border-slate-400 mb-1 ml-auto" />
                  <span className="font-semibold uppercase tracking-wider">
                    Cashier / Authorized Signatory
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex gap-2.5">
              <button
                type="button"
                onClick={printReceipt}
                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer size={15} /> Print / Download PDF
              </button>
              <button
                type="button"
                onClick={() => setViewReceipt(null)}
                className="px-5 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentFees;
