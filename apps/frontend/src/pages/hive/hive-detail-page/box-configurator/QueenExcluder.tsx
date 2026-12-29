import { useTranslation } from 'react-i18next';

export const QueenExcluder = () => {
  const { t } = useTranslation('hive');
  return (
    <div className="relative my-1 h-2 text-muted-foreground">
      {/* The excluder's bars */}
      <div className="absolute inset-0 rounded-sm bg-[repeating-linear-gradient(90deg,currentColor_0,currentColor_2px,transparent_2px,transparent_6px)]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="bg-card px-2 text-xs">
          {t('boxConfigurator.queenExcluderLabel')}
        </span>
      </div>
    </div>
  );
};
