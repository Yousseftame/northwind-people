import { env } from "../src/config/env.js";
import { hashPassword } from "../src/lib/password.js";
import { newPasswordSchema } from "@ems/contracts";
import { prisma } from "../src/lib/prisma.js";
import { createEmployeeSchema } from "@ems/contracts";

const teams = [
  [
    "Engineering",
    "Software Engineer",
    "Layla Haddad|Mateo Cruz|Priya Nair|Jonas Weber|Hana Park|Omar Farouk|Grace Mensah|Noah Brooks|Imani Okoro|Aiko Mori",
  ],
  ["Product", "Product Manager", "Amir Salem|Sofia Rossi|Mei Chen|Ravi Das|Emma Reed|Luca Costa|Salma Adel"],
  [
    "Design",
    "Product Designer",
    "Zara Khan|Daniel Silva|Nadia Ali|Lucas Meyer|Nora Blake|Min Seo|Anna Novak",
  ],
  [
    "Marketing",
    "Marketing Specialist",
    "Yara Mansour|Luis Rivera|Samira Aziz|Leo Fischer|Maya Patel|Jade Liu|Adam Kelly",
  ],
  [
    "Sales",
    "Account Executive",
    "Sara Amin|Ethan King|Leila Rahman|Diego Garcia|Fatima Noor|Theo Martin|Ana Santos|Kwame Boateng",
  ],
  [
    "Customer Success",
    "Customer Success Manager",
    "Mina Aziz|Helen Wong|Kofi Owusu|Julia Lopez|Tom Murphy|Rina Ito|Tariq Osman|Elena Petrova",
  ],
  ["Finance", "Financial Analyst", "Ali Hassan|Chloe Laurent|Arjun Rao|Mary Adams|Hugo Lima|Esra Kaya"],
  [
    "People Operations",
    "HR Specialist",
    "Clara Diaz|Ahmed Khalil|Li Zhang|David Wilson|Amara Diallo|Lina Abbas|Ben Scott",
  ],
] as const;
/** Job titles per department; employees cycle through them so the demo data looks like a real org chart. */
const titles: Record<(typeof teams)[number][0], string[]> = {
  Engineering: [
    "Engineering Manager",
    "Staff Software Engineer",
    "Senior Backend Engineer",
    "Frontend Engineer",
    "DevOps Engineer",
    "QA Engineer",
    "Software Engineer",
  ],
  Product: ["Head of Product", "Senior Product Manager", "Product Manager", "Product Analyst"],
  Design: ["Design Lead", "Senior Product Designer", "UX Researcher", "Product Designer"],
  Marketing: [
    "Marketing Director",
    "Content Strategist",
    "Growth Marketer",
    "Brand Designer",
    "Marketing Specialist",
  ],
  Sales: ["Sales Director", "Senior Account Executive", "Account Executive", "Sales Development Rep"],
  "Customer Success": [
    "Head of Customer Success",
    "Customer Success Manager",
    "Support Engineer",
    "Support Specialist",
  ],
  Finance: ["Finance Director", "Senior Accountant", "Financial Analyst", "Payroll Specialist"],
  "People Operations": [
    "Head of People",
    "HR Business Partner",
    "Talent Acquisition Specialist",
    "People Operations Coordinator",
  ],
};
let index = 0;
try {
  for (const [name, title, names] of teams) {
    const department = await prisma.department.upsert({ where: { name }, create: { name }, update: {} });
    for (const [position, fullName] of names.split("|").entries()) {
      const [firstName, lastName] = fullName.split(" ");
      const month = String((index % 12) + 1).padStart(2, "0");
      const hireDate = index >= 58 ? `2026-12-${index - 30}` : `${2015 + (index % 11)}-${month}-15`;
      const input = createEmployeeSchema.parse({
        firstName,
        lastName,
        email: fullName.replace(" ", ".") + "@northwind.example",
        phone: index % 11 === 0 ? null : `+1 202 555 01${String(index).padStart(2, "0")}`,
        jobTitle: titles[name][position] ?? titles[name].at(-1) ?? title,
        departmentId: department.id,
        hireDate,
        employmentStatus: index % 10 === 2 ? "ON_LEAVE" : index % 10 === 7 ? "TERMINATED" : "ACTIVE",
      });
      // Preserve edits when the demo records already exist.
      await prisma.employee.upsert({
        where: { email: input.email },
        create: { ...input, hireDate: new Date(hireDate) },
        update: {},
      });
      index++;
    }
  }
  console.log(`Seeded or retained ${teams.length} departments and ${index} employees.`);
  if (env.NODE_ENV !== "production") {
    const accounts = [
      {
        email: "admin@northwind.example",
        name: "Avery Admin",
        role: "ADMIN",
        password: env.SEED_ADMIN_PASSWORD,
      },
      {
        email: "viewer@northwind.example",
        name: "Vic Viewer",
        role: "VIEWER",
        password: env.SEED_VIEWER_PASSWORD,
      },
    ] as const;
    for (const { password, ...user } of accounts) {
      if (!password) {
        console.log("Set SEED_" + user.role + "_PASSWORD locally to seed the " + user.role + " account.");
        continue;
      }
      const parsed = newPasswordSchema.safeParse(password);
      if (!parsed.success)
        throw new Error("Invalid SEED_" + user.role + "_PASSWORD: " + parsed.error.issues[0]?.message);
      const passwordHash = await hashPassword(parsed.data);
      await prisma.user.upsert({
        where: { email: user.email },
        create: { ...user, passwordHash },
        update: {},
      });
    }
  }
} finally {
  await prisma.$disconnect();
}
