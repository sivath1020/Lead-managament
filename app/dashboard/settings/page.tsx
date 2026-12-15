"use client";

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Settings</h1>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4 border-b pb-2">System Configuration</h3>
        
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Company Name</label>
            <input type="text" disabled value="Aspire Holidays" className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-50 text-slate-500" />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Timezone</label>
            <select disabled className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-50 text-slate-500">
              <option>Asia/Kolkata (IST)</option>
            </select>
          </div>

          <div className="pt-4">
            <button disabled className="bg-slate-300 text-slate-500 px-4 py-2 rounded-md font-medium cursor-not-allowed">
              Save Settings
            </button>
            <p className="text-xs text-slate-400 mt-2">Configuration is currently managed via environment variables.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
