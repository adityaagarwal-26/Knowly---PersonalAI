import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

import "./MarkdownRenderer.css";

function CodeBlock({ language, codeText }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span className="md-code-lang">{language || "code"}</span>
        <button
          type="button"
          className="md-copy-btn"
          onClick={handleCopy}
          title="Copy code"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="md-pre">
        <code>{codeText}</code>
      </pre>
    </div>
  );
}

const markdownComponents = {
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children;
    if (child && typeof child === "object" && child.props) {
      const className = child.props.className || "";
      const match = /language-([^\s]+)/.exec(className);
      const language = match ? match[1] : "";
      const codeText = String(child.props.children ?? "").replace(/\n$/, "");
      return <CodeBlock language={language} codeText={codeText} />;
    }
    return <pre className="md-pre">{children}</pre>;
  },
  code({ className, children, ...props }) {
    return (
      <code className={className ? `${className} md-inline-code` : "md-inline-code"} {...props}>
        {children}
      </code>
    );
  },
  a({ href, children, ...props }) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  },
  table({ children }) {
    return (
      <div className="md-table-wrapper">
        <table>{children}</table>
      </div>
    );
  },
};

function MarkdownRenderer({ content }) {
  return (
    <div className="md-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content || ""}
      </ReactMarkdown>
    </div>
  );
}

export default MarkdownRenderer;
