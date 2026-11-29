export const LEVEL_LABEL = { low: 'Low', medium: 'Medium', high: 'High' };

export const RiskBadge = ({ level }) => <span className={`risk ${level}`}>{LEVEL_LABEL[level]} risk</span>;
export const Dot = ({ level }) => <span className={`dot ${level}`} title={`${LEVEL_LABEL[level]} risk`} />;
