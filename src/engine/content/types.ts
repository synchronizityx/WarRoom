export interface PackChoice {
  id?: string;
  label: string;
  hint?: string;
  effects?: Record<string, number>;
  outcome?: string;
}

export interface PackEvent {
  id: string;
  era?: string;
  tier?: string;
  minTurn?: number;
  requires?: string | null;
  tags?: string[];
  title: string;
  brief?: string;
  body?: string;
  angles?: string[];
  choices: PackChoice[];
}

export interface ContentPack {
  id: string;
  version: number;
  eras: string[];
  events: PackEvent[];
}

export interface TickerBlurb {
  id: string;
  cells?: string[];
  text: string;
  fictional?: boolean;
}
