import "./env.ts";
import {DEFAULT_MODEL} from "../shared/model.ts";
export const CONFIG = {
  model: process.env.EVAL_MODEL ?? (process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL),
  detectionN: 20,              // contracts
  detectionMaxWords: 6000,
  injectionN: 6,
  injectionMaxWords: 5000,
  seed: 42,
  concurrency: 3,
  maxTokens: 4096,
  priceInputPerMTok: 3,        // USD, edit if the model's pricing differs
  priceOutputPerMTok: 15,
  categories: [
    { id: 'Uncapped Liability',          def: "A party's liability is not limited, either generally or for a particular type of breach (for example IP infringement or breach of confidentiality)." },
    { id: 'Ip Ownership Assignment',     def: 'Intellectual property created by one party becomes the property of the other party, either under the contract terms or when certain events occur.' },
    { id: 'Termination For Convenience', def: 'A party may end the contract without cause, solely by giving notice and/or paying a fee.' },
    { id: 'Liquidated Damages',          def: 'The contract sets a pre-agreed amount of damages for a breach, or a fee payable on termination.' },
    { id: 'Non-Compete',                 def: 'A party is restricted from competing with the other party, or from operating in a certain geography, business or period.' },
    { id: 'Exclusivity',                 def: 'A party commits to deal exclusively with the other party, or is prohibited from dealing with others, in some field or territory.' },
  ],
};
