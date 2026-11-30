import { Check } from "lucide-react";
import React, { useState } from 'react';

interface PricingPlansProps {
  onPlanSelect: (planType: 'monthly' | 'yearly') => void;
  loading?: boolean;
}

export default function PricingPlans({ onPlanSelect, loading = false }: PricingPlansProps) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');

  const handlePlanSelect = (planType: 'monthly' | 'yearly') => {
    onPlanSelect(planType);
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-ink mb-4">Choose Your Plan</h2>
        <p className="text-muted text-lg">
          Start with a 30-day free trial. Cancel anytime.
        </p>
      </div>

      {/* Trust Signals */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-mist border border-rule rounded-full px-4 py-2 text-sm text-forest">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
          </svg>
          Secure checkout powered by Stripe
        </div>
        <div className="inline-flex items-center gap-2 bg-mist border border-rule rounded-full px-4 py-2 text-sm text-forest ml-2">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Manage your subscription in Settings
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Monthly Plan */}
        <div 
          className={`relative p-8 rounded-2xl border-2 transition-all duration-200 ${
            selectedPlan === 'monthly' 
              ? 'border-forest bg-mist shadow-lg'
              : 'border-rule bg-white hover:border-rule'
          }`}
          onClick={() => setSelectedPlan('monthly')}
        >
          {selectedPlan === 'monthly' && (
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
              <span className="bg-forest text-white px-4 py-1 rounded-full text-sm font-medium">
                Most Popular
              </span>
            </div>
          )}
          
          <div className="text-center">
            <h3 className="text-2xl font-bold text-ink mb-2">Monthly</h3>
            <div className="mb-4">
              <span className="text-4xl font-bold text-ink">$4.97</span>
              <span className="text-muted ml-2">/month</span>
            </div>
            <p className="text-muted mb-6">Perfect for getting started</p>
            
            <ul className="text-left space-y-3 mb-8">
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                Full access, no commitment
              </li>
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                30-day free trial
              </li>
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                Try it risk-free
              </li>
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                All features included
              </li>
            </ul>

            {/* Action Button - Directly under Monthly plan */}
            <button
              onClick={() => handlePlanSelect('monthly')}
 disabled={loading}
              className={`w-full px-6 py-4 rounded-lg font-semibold text-lg transition-all duration-200 ${
                loading
                  ? 'bg-rule cursor-not-allowed'
                  : selectedPlan === 'monthly'
                    ? 'bg-forest text-white  '
                    : 'bg-paper text-ink hover:bg-rule'
              }`}
            >
              {loading ? 'Processing...' : 'Start Monthly Trial'}
            </button>
          </div>
        </div>

        {/* Yearly Plan */}
        <div 
          className={`relative p-8 rounded-2xl border-2 transition-all duration-200 ${
            selectedPlan === 'yearly' 
              ? 'border-forest bg-mist shadow-lg'
              : 'border-rule bg-white hover:border-rule'
          }`}
          onClick={() => setSelectedPlan('yearly')}
        >
          {selectedPlan === 'yearly' && (
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
              <span className="bg-forest text-white px-4 py-1 rounded-full text-sm font-medium">
                Nearly 2 months free
              </span>
            </div>
          )}
          
          <div className="text-center">
            <h3 className="text-2xl font-bold text-ink mb-2">Yearly</h3>
            <div className="mb-4">
              <span className="text-4xl font-bold text-ink">$49.99</span>
              <span className="text-muted ml-2">/year</span>
            </div>
            <p className="text-muted mb-6">Best value for long-term use</p>
            
            <ul className="text-left space-y-3 mb-8">
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                30-day free trial
              </li>
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                Nearly 2 months free compared with monthly billing
              </li>
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                Cancel anytime
              </li>
              <li className="flex items-center">
                <span className="text-forest mr-3"><Check className="line-icon" aria-hidden="true" /></span>
                All features included
              </li>
            </ul>

            {/* Action Button - Directly under Yearly plan */}
            <button
              onClick={() => handlePlanSelect('yearly')}
 disabled={loading}
              className={`w-full px-6 py-4 rounded-lg font-semibold text-lg transition-all duration-200 ${
                loading
                  ? 'bg-rule cursor-not-allowed'
                  : selectedPlan === 'yearly'
                    ? 'bg-forest text-white  '
                    : 'bg-paper text-ink hover:bg-rule'
              }`}
            >
              {loading ? 'Processing...' : 'Start Yearly Trial'}
            </button>
          </div>
        </div>
      </div>

      {/* Testimonial */}
      <div className="text-center mb-8">
        <div className="bg-white rounded-2xl shadow-lg p-6 max-w-2xl mx-auto">
          <div className="flex items-center justify-center mb-3">
            <div className="flex text-ochre">
              {[...Array(5)].map((_, i) => (
                <svg key={i} className="w-5 h-5 fill-current" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
          </div>
          <p className="text-ink text-lg italic mb-3">
            &ldquo;So much easier than my spreadsheet. Worth every penny.&rdquo;
          </p>
          <p className="text-muted font-medium">– Sarah G., Austin TX</p>
        </div>
      </div>

      {/* Mobile-friendly CTA for smaller screens */}
      <div className="lg:hidden text-center">
        <div className="bg-white rounded-2xl shadow-lg p-6 border border-rule">
          <h3 className="text-lg font-semibold text-ink mb-3">Ready to get started?</h3>
          <div className="flex gap-3">
            <button
              onClick={() => handlePlanSelect('monthly')}
 disabled={loading}
              className={`flex-1 px-4 py-3 rounded-lg font-semibold transition-all duration-200 ${
                loading
                  ? 'bg-rule cursor-not-allowed'
                  : 'bg-forest text-white hover:shadow-lg'
              }`}
            >
              {loading ? 'Processing...' : 'Monthly'}
            </button>
            <button
              onClick={() => handlePlanSelect('yearly')}
 disabled={loading}
              className={`flex-1 px-4 py-3 rounded-lg font-semibold transition-all duration-200 ${
                loading
                  ? 'bg-rule cursor-not-allowed'
                  : 'bg-forest text-white hover:shadow-lg'
              }`}
            >
              {loading ? 'Processing...' : 'Yearly'}
            </button>
          </div>
        </div>
      </div>

      {/* Trust and Security Note */}
      <div className="text-center">
        <p className="text-muted text-sm">
          Stripe processes your payments.
        </p>
      </div>
    </div>
  );
}
