import { zahl } from '../../../../utils/zahlen';
import Icon from '../../../icons/Icon';
import ZahlFeld from '../../../ZahlFeld';
import { euro } from './gemeinsam';

export default function BlackjackGewinn({
  managers, addToPlayerAccount, toggleAdvancedButtons, showAdvancedButtons, customAmounts,
  handleCustomAmountChange, addCustomAmount, addTieGame,
}) {
  return (
    <div className="modern-card mb-6">
      <h4 className="karten-titel mb-4 text-system-orange flex items-center gap-2">
        <Icon name="play" size={17} strokeWidth={2.2} className="inline mr-1.5 -mt-0.5" />Gewinn eintragen
      </h4>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Alexander Main Buttons */}
        <div className="space-y-3">
          <h5 className="font-medium text-system-blue text-center mb-3 inline-flex items-center justify-center gap-2 w-full"><span className="w-2 h-2 rounded-full bg-system-blue" />{managers.aek.name}</h5>
          
          {/* Main action buttons - Always visible for mobile */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => addToPlayerAccount('alexander', 5.00)}
              className="btn-soft btn-soft-green px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              Win<br/>+5,00 €
            </button>
            <button
              onClick={() => addToPlayerAccount('alexander', 7.50)}
              className="btn-soft btn-soft-purple px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              Blackjack<br/>+7,50 €
            </button>
            <button
              onClick={() => addToPlayerAccount('alexander', 2.50)}
              className="btn-soft btn-soft-orange px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              BJ-Push<br/>+2,50 €
            </button>
            <button
              onClick={() => addToPlayerAccount('alexander', 10.00)}
              className="btn-soft btn-soft-red px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              Double<br/>+10,00 €
            </button>
          </div>

          {/* Collapsible Secondary Buttons - Mobile Optimized */}
          <div className="text-center">
            <button
              onClick={() => toggleAdvancedButtons('alexander')}
              className="bg-system-blue/15 hover:bg-system-blue/25 text-system-blue px-4 py-2 rounded-lg text-sm font-medium transition-all border border-system-blue/45 hover:border-system-blue/45 min-h-[44px]"
            >
              {showAdvancedButtons.alexander ? 'Weniger Beträge' : 'Mehr Beträge'}
            </button>
          </div>

          {/* Collapsible Step buttons */}
          {showAdvancedButtons.alexander && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3 animate-fade-in">
              {[2.50, 5.00, 7.50, 10.00, 12.50, 15.00, 17.50, 20.00, 22.50, 25.00, 27.50, 30.00].map(amount => (
                <button
                  key={amount}
                  onClick={() => addToPlayerAccount('alexander', amount)}
                  className="bg-system-blue/15 hover:bg-system-blue/25 text-system-blue px-3 py-3 rounded-md text-sm font-medium transition-all border border-system-blue/45 hover:border-system-blue/45 min-h-[44px]"
                >
                  +{euro(amount)}
                </button>
              ))}
            </div>
          )}

          {/* Custom Amount Input - Always visible */}
          <div className="mt-3 p-2 bg-system-blue/10 rounded-lg border border-system-blue/25">
            <h6 className="text-xs font-medium text-system-blue mb-1 inline-flex items-center gap-1"><Icon name="euro" size={12} strokeWidth={2.4} />Eigener Betrag:</h6>
            <div className="flex gap-1">
              <ZahlFeld
                wert={customAmounts.alexander}
                onChange={(w) => handleCustomAmountChange('alexander', w)}
                placeholder="0,00"
                className="flex-1 px-2 py-2 border border-system-blue/45 rounded-md text-xs text-center focus:outline-none focus:ring-1 focus:ring-system-blue min-h-[36px] max-w-[80px]"
              />
              <button
                onClick={() => addCustomAmount('alexander')}
                disabled={!(zahl(customAmounts.alexander) > 0)}
                className="bg-system-blue hover:bg-system-blue disabled:bg-border-strong text-white px-2 py-2 rounded-md text-xs font-medium transition-all min-h-[36px] min-w-[36px]"
              >
                +€
              </button>
            </div>
          </div>
        </div>

        {/* Philip Main Buttons */}
        <div className="space-y-3">
          <h5 className="font-medium text-system-red text-center mb-3 inline-flex items-center justify-center gap-2 w-full"><span className="w-2 h-2 rounded-full bg-system-red" />{managers.real.name}</h5>
          
          {/* Main action buttons - Always visible for mobile */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => addToPlayerAccount('philip', 5.00)}
              className="btn-soft btn-soft-green px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              Win<br/>+5,00 €
            </button>
            <button
              onClick={() => addToPlayerAccount('philip', 7.50)}
              className="btn-soft btn-soft-purple px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              Blackjack<br/>+7,50 €
            </button>
            <button
              onClick={() => addToPlayerAccount('philip', 2.50)}
              className="btn-soft btn-soft-orange px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              BJ-Push<br/>+2,50 €
            </button>
            <button
              onClick={() => addToPlayerAccount('philip', 10.00)}
              className="btn-soft btn-soft-red px-1 py-3 rounded-xl font-bold text-caption1 whitespace-nowrap min-h-[56px]"
            >
              Double<br/>+10,00 €
            </button>
          </div>

          {/* Collapsible Secondary Buttons - Mobile Optimized */}
          <div className="text-center">
            <button
              onClick={() => toggleAdvancedButtons('philip')}
              className="bg-system-red/15 hover:bg-system-red/25 text-system-red px-4 py-2 rounded-lg text-sm font-medium transition-all border border-system-red/45 min-h-[44px]"
            >
              {showAdvancedButtons.philip ? 'Weniger Beträge' : 'Mehr Beträge'}
            </button>
          </div>

          {/* Collapsible Step buttons */}
          {showAdvancedButtons.philip && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3 animate-fade-in">
              {[2.50, 5.00, 7.50, 10.00, 12.50, 15.00, 17.50, 20.00, 22.50, 25.00, 27.50, 30.00].map(amount => (
                <button
                  key={amount}
                  onClick={() => addToPlayerAccount('philip', amount)}
                  className="bg-system-red/15 hover:bg-system-red/25 text-system-red px-3 py-3 rounded-md text-sm font-medium transition-all border border-system-red/45 min-h-[44px]"
                >
                  +{euro(amount)}
                </button>
              ))}
            </div>
          )}

          {/* Custom Amount Input - Always visible */}
          <div className="mt-3 p-2 bg-system-red/10 rounded-lg border border-system-red/25">
            <h6 className="text-xs font-medium text-system-red mb-1 inline-flex items-center gap-1"><Icon name="euro" size={12} strokeWidth={2.4} />Eigener Betrag:</h6>
            <div className="flex gap-1">
              <ZahlFeld
                wert={customAmounts.philip}
                onChange={(w) => handleCustomAmountChange('philip', w)}
                placeholder="0,00"
                className="flex-1 px-2 py-2 border border-system-red/45 rounded-md text-xs text-center focus:outline-none focus:ring-1 focus:ring-system-red min-h-[36px] max-w-[80px]"
              />
              <button
                onClick={() => addCustomAmount('philip')}
                disabled={!(zahl(customAmounts.philip) > 0)}
                className="bg-system-red hover:bg-system-red disabled:bg-border-strong text-white px-2 py-2 rounded-md text-xs font-medium transition-all min-h-[36px] min-w-[36px]"
              >
                +€
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tie Button - Central */}
      <div className="mt-6 text-center">
        <button
          onClick={addTieGame}
          className="btn-secondary w-full"
        >
          Unentschieden (0 €)
        </button>
      </div>
    </div>
  );
}
