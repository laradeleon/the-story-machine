// Definition of the Node types in the Abstract Syntax tree that we are going to use to pass to the Parser for JSON conversion

export type NodeType =
  | 'StoryNode'
  | 'DialogueNode'
  | 'ProseNode'
  | 'BackgroundNode'
  | 'EnterNode'
  | 'ExitNode'
  | 'ChoiceNode'
  | 'ChoiceOptionNode'
  | 'FlagNode'
  | 'EndNode'
  | 'GotoNode';

export interface BaseNode {
  kind: NodeType;
  lineNumber: number;
}

//StoryNode is the top node encapsulating the whole story
export interface StoryNode extends BaseNode {
  kind: 'StoryNode';
  body: ASTNode[];
}

export interface DialogueNode extends BaseNode {
  kind: 'DialogueNode';
  speaker: string;
  emotion: string | null; // only when this line names one, e.g. Dave is angry: "..."
  text: string;
}

export interface ProseNode extends BaseNode {
  kind: 'ProseNode';
  text: string;
}

export interface BackgroundNode extends BaseNode {
  kind: 'BackgroundNode';
  background: string;
}

export interface EnterNode extends BaseNode {
  kind: 'EnterNode';
  character: string;
}

export interface ExitNode extends BaseNode {
  kind: 'ExitNode';
  character: string;
}

export interface ChoiceNode extends BaseNode {
  kind: 'ChoiceNode';
  options: ChoiceOptionNode[];
}

export interface ChoiceOptionNode extends BaseNode {
  kind: 'ChoiceOptionNode';
  text: string;
  destination: string; //text of what flag we go to
}

export interface FlagNode extends BaseNode {
  kind: 'FlagNode';
  name: string;
}

export interface EndNode extends BaseNode {
  kind: 'EndNode';
}

export interface GotoNode extends BaseNode {
  kind: 'GotoNode';
  destination: string; //name of our destination flag
}

// Union of nodes that can appear in the story body
export type ASTNode =
  | DialogueNode
  | ProseNode
  | BackgroundNode
  | EnterNode
  | ExitNode
  | ChoiceNode
  | FlagNode
  | EndNode
  | GotoNode;
