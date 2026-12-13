import { CircleAlert, CircleCheck, CalendarDays, CircleX, Info } from "lucide-react";
import React, { useState } from 'react';
import { useSubscription } from '../hooks/useSubscription';
import { auth } from '../firebase';

export default function SubscriptionStatus() {
  const { subscription, loading, isInTrial, getDaysLeftInTrial, getSubscriptionStatus } = useSubscription();
  const [portalLoading, setPortalLoading] = useState(false);

  const handleManageBilling = async () => {
    if (!auth.currentUser) return;
    
    setPortalLoading(true);
    try {
      const response = await fetch('/api/stripe/create-portal-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization:'Bearer '+await auth.currentUser.getIdToken(),
        },
        body: JSON.stringify({
          userId: auth.currentUser.uid,
        }),
      });

      const { url, error } = await response.json();
      
      if (error) {
        console.error('Error creating portal session:', error);
        alert('Unable to open billing portal. Please try again.');
        return;
      }

      if (url) {
        window.location.href = url;
      }
    } catch (error) {
      console.error('Error creating portal session:', error);
      alert('Unable to open billing portal. Please try again.');
    } finally {
      setPortalLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-rule rounded w-1/3 mb-4"></div>
          <div className="h-6 bg-rule rounded w-1/2 mb-2"></div>
          <div className="h-4 bg-rule rounded w-2/3"></div>
        </div>
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="bg-mist border border-rule rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-parchment rounded-lg flex items-center justify-center flex-shrink-0">
            <span className="text-2xl"><CircleAlert className="line-icon" aria-hidden="true" /></span>
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-ochre mb-2">No Active Subscription</h3>
            <p className="text-ochre mb-4">
              You need an active subscription to access all features. Start your 30-day free trial today.
            </p>
            <a
              href="/signup?plan=monthly"
              className="bg-forest text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 inline-block"
            >
              Start my free trial
            </a>
          </div>
        </div>
      </div>
    );
  }

  const getStatusColor = () => {
    switch (subscription.status) {
      case 'trialing':
        return 'text-forest';
      case 'active':
        return 'text-forest';
      case 'past_due':
        return 'text-ochre';
      case 'canceled':
        return 'text-danger';
      default:
        return 'text-muted';
    }
  };

  const getStatusIcon = () => {
    switch (subscription.status) {
      case 'trialing':
        return <CalendarDays className="line-icon" aria-hidden="true" />;
      case 'active':
        return <CircleCheck className="line-icon" aria-hidden="true" />;
      case 'past_due':
        return <CircleAlert className="line-icon" aria-hidden="true" />;
      case 'canceled':
        return <CircleX className="line-icon" aria-hidden="true" />;
      default:
        return <Info className="line-icon" aria-hidden="true" />;
    }
  };

  return (
    <div id="subscription" className="bg-white rounded-2xl shadow-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-mist rounded-lg flex items-center justify-center">
            <span className="text-xl">{getStatusIcon()}</span>
          </div>
          <div>
            <h3 className="text-lg font-bold text-ink">Subscription Status</h3>
            <p className="text-muted text-sm">Manage your subscription</p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor()} bg-mist`}>
          {getSubscriptionStatus()}
        </span>
      </div>

      <div className="space-y-4">
        {isInTrial() && (
          <div className="bg-mist border border-rule rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-forest">Free Trial</h4>
                <p className="text-forest text-sm">
                  {getDaysLeftInTrial()} days remaining
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-forest">
                  {getDaysLeftInTrial()}
                </div>
                <div className="text-xs text-forest">days left</div>
              </div>
            </div>
          </div>
        )}

        {subscription.planType && (
          <div className="flex justify-between items-center py-2">
            <span className="text-muted">Plan:</span>
            <span className="font-semibold text-ink capitalize">
              {subscription.planType} ({subscription.planType === 'monthly' ? '$4.97/month' : '$49.99/year'})
            </span>
          </div>
        )}

        {subscription.currentPeriodEnd && (
          <div className="flex justify-between items-center py-2">
            <span className="text-muted">Next billing:</span>
            <span className="font-semibold text-ink">
              {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
            </span>
          </div>
        )}

        {subscription.couponCode && (
          <div className="flex justify-between items-center py-2">
            <span className="text-muted">Coupon applied:</span>
            <span className="font-semibold text-forest">
              {subscription.couponCode}
            </span>
          </div>
        )}
      </div>

      <div className="mt-6 pt-4 border-t border-rule">
        <div className="flex gap-3">
          <button
            onClick={handleManageBilling}
 disabled={portalLoading}
            className="flex-1 bg-paper text-ink px-4 py-2 rounded-lg font-medium hover:bg-rule transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {portalLoading ? 'Loading...' : 'Manage Billing'}
          </button>
          <button
            onClick={() => window.open('https://support.stripe.com', '_blank')}
            className="flex-1 bg-mist text-forest px-4 py-2 rounded-lg font-medium hover:bg-mist transition-colors"
          >
            Get Help
          </button>
        </div>
      </div>
    </div>
  );
}
