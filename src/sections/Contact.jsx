import { useEffect, useRef, useState } from "react";
import emailjs from "@emailjs/browser";
import {
  FaArrowRight as ArrowUpRight,
  FaCheck as Check,
  FaEnvelope as Mail,
  FaGithub as Github,
  FaLinkedin as Linkedin,
  FaPaperPlane as Send,
} from "react-icons/fa6";
import "./Contact.css";

const contactLinks = [
  {
    label: "Email",
    value: "hprabandhakavi@gmail.com",
    href: "mailto:hprabandhakavi@gmail.com",
    Icon: Mail,
  },
  {
    label: "GitHub",
    value: "github.com/Harshavardhanlav",
    href: "https://github.com/Harshavardhanlav",
    Icon: Github,
  },
  {
    label: "LinkedIn",
    value: "linkedin.com/in/harsha-prabandhakavi-46ba6a3b1",
    href: "https://www.linkedin.com/in/harsha-prabandhakavi-46ba6a3b1/",
    Icon: Linkedin,
  },
];

export default function Contact() {
  const sectionRef = useRef(null);
  const submissionLockRef = useRef(false);
  const [isVisible, setIsVisible] = useState(false);
  const [status, setStatus] = useState("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16 },
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const website = formData.get("website");
    if (typeof website === "string" && website.trim()) {
      setStatus("error");
      setStatusMessage("Unable to send your message.");
      return;
    }

    if (submissionLockRef.current) return;
    submissionLockRef.current = true;

    const payload = {
      name: formData.get("name"),
      email: formData.get("email"),
      subject: formData.get("subject"),
      message: formData.get("message"),
    };

    setIsSubmitting(true);
    setStatus("sending");
    setStatusMessage("Sending your message...");

    try {
      const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
      const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
      const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
      if (!serviceId || !templateId || !publicKey) {
        throw new Error("EmailJS is not configured. Check the VITE_EMAILJS_* variables.");
      }

      await emailjs.send(serviceId, templateId, payload, publicKey);

      form.reset();
      setStatus("success");
      setStatusMessage("Message sent successfully. Thank you for reaching out.");
    } catch (error) {
      setStatus("error");
      const emailJsError = error && typeof error === "object" && typeof error.text === "string"
        ? error.text
        : error instanceof Error
          ? error.message
          : "Unable to send your message. Please try again.";
      setStatusMessage(emailJsError);
    } finally {
      submissionLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="contact"
      className={`contact-section${isVisible ? " is-visible" : ""}`}
      aria-labelledby="contact-title"
    >
      <div className="contact-noise" aria-hidden="true" />
      <div className="contact-frame" aria-hidden="true">
        <span className="contact-frame__corner contact-frame__corner--top" />
        <span className="contact-frame__corner contact-frame__corner--bottom" />
      </div>

      <div className="contact-shell">
        <div className="contact-main">
          <div className="contact-copy contact-reveal">
            <div className="contact-kicker">
              <strong>07</strong>
              <span>/ 07</span>
              <i aria-hidden="true" />
              <span>Contact</span>
            </div>

            <h1 id="contact-title" className="contact-title">
              Let&apos;s build <em>something.</em>
            </h1>
            <p className="contact-intro">
              Have an idea, project, or opportunity in mind?
              <br />
              Let&apos;s connect and build something meaningful together.
            </p>

            <div className="contact-links" aria-label="Contact links">
              {contactLinks.map(({ label, value, href, Icon }, index) => (
                <a
                  className="contact-link"
                  href={href}
                  key={label}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel={href.startsWith("http") ? "noreferrer" : undefined}
                  style={{ "--reveal-index": index }}
                >
                  <span className="contact-link__icon" aria-hidden="true">
                    <Icon size={19} strokeWidth={1.8} />
                  </span>
                  <span className="contact-link__text">
                    <strong>{label}</strong>
                    <span>{value}</span>
                  </span>
                  <ArrowUpRight
                    className="contact-link__arrow"
                    aria-hidden="true"
                    size={16}
                  />
                </a>
              ))}
            </div>
          </div>

          <div className="contact-form-wrap contact-reveal">
            <div className="contact-form-heading">
              <Send size={16} aria-hidden="true" />
              <h2>Send a message</h2>
              <span aria-hidden="true" />
            </div>

            <form className="contact-form" onSubmit={handleSubmit}>
              <label htmlFor="contact-name">Your name</label>
              <input
                id="contact-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Enter your name"
                maxLength={100}
                required
              />

              <label htmlFor="contact-email">Your email</label>
              <input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                maxLength={254}
                required
              />

              <label htmlFor="contact-subject">Subject</label>
              <input
                id="contact-subject"
                name="subject"
                type="text"
                placeholder="What is this about?"
                maxLength={200}
                required
              />

              <label htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                name="message"
                rows="5"
                placeholder="Tell me about your idea, project, or opportunity..."
                maxLength={5000}
                required
              />

              <div className="contact-honeypot" aria-hidden="true">
                <label htmlFor="contact-website">Leave this field empty</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex="-1"
                  autoComplete="off"
                />
              </div>

              <button className="contact-submit" type="submit" disabled={isSubmitting}>
                {status === "success" ? (
                  <>
                    <Check size={17} aria-hidden="true" />
                    Message sent
                  </>
                ) : isSubmitting ? (
                  <>
                    <Send size={17} aria-hidden="true" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send size={17} aria-hidden="true" />
                    Send message
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>

              <p id="contact-status" className={`contact-status contact-status--${status}`} role="status" aria-live="polite" aria-atomic="true">
                {statusMessage}
              </p>
            </form>
          </div>
        </div>

        <footer className="contact-footer contact-reveal">
          <div className="contact-signature">
            <strong>Harsha</strong>
            <span>CSE student · MERN stack developer</span>
          </div>
          <div className="contact-motto">
            <i aria-hidden="true" />
            <span>Building · Learning · Growing</span>
            <i aria-hidden="true" />
          </div>
          <p>© 2026 Harsha Prabandhakavi</p>
        </footer>
      </div>
    </section>
  );
}
