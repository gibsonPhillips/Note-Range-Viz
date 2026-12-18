const emailBtn = document.getElementById("email-btn");
const emailStatus = document.getElementById("email-status");
const EMAIL_ADDRESS = "gcaryp4@gmail.com";

emailBtn.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(EMAIL_ADDRESS);
        emailBtn.textContent = "Email Copied!";
        emailStatus.textContent = `Copied email address to your clipboard.`;
    } catch {
        emailStatus.textContent = `Opening your mail app — or reach me at ${EMAIL_ADDRESS}.`;
    }

    setTimeout(() => {
        emailBtn.textContent = "Email Me";
        emailStatus.textContent = "";
    }, 2500);
});