
export const groupAllocationHtml = `
    <h1>Group Allocation: {{ courseName }}</h1>
    <p>Hello <strong>{{ studentName }}</strong>,</p>
    <p>Group allocations for <strong>{{ courseName }}</strong> ({{ groupSet }}) have been finalized.</p>
    <div class="card" style="border-left: 4px solid #10b981; background-color: #ecfdf5;">
        <p style="font-size: 16px; margin: 0;">You have been assigned to: <strong>{{ groupName }}</strong></p>
    </div>
    <div class="card">
        <p style="margin: 5px 0;"><strong>Group Leader:</strong> {{ leaderName }}</p>
        <p style="margin: 5px 0;"><strong>Leader Contact:</strong> {{ leaderContact }}</p>
    </div>
    <div style="text-align: center; margin: 30px 0;">
        <a href="{{ origin }}/#/groups" class="btn">View Group Members</a>
    </div>
`;
